import { passwordChangedMail, passwordResetMail, sendMail } from "./email";

const ACCOUNTS_KEY = "nk.accounts.v1";
const SESSION_KEY = "nk.session.v1";
const RESETS_KEY = "nk.resets.v1";
const ATTEMPTS_KEY = "nk.attempts.v1";

export const RESET_MINUTES = 30;
export const RESET_REQUESTS_PER_HOUR = 3;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

let kdfIterations = 210_000;
/** Tests lower this so hashing is quick. Never call it in the app. */
export const _setKdfIterations = (n: number) => { kdfIterations = n; };

interface Account { email: string; salt: string; hash: string; iterations: number; sessionVersion: number; createdAt: string }
interface ResetToken { tokenHash: string; email: string; expiresAt: number; requestedAt: number; used: boolean }
interface Session { email: string; v: number }

function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable: nothing persists */ }
}

export const normaliseEmail = (e: string) => e.trim().toLowerCase();
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export function passwordProblem(password: string, email = ""): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (password.length > MAX_PASSWORD) return `Use at most ${MAX_PASSWORD} characters.`;
  if (email && password.toLowerCase() === normaliseEmail(email)) return "Your password cannot be your email address.";
  return null;
}

// ---------- hashing ----------
const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : b)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return toB64(bits);
}

function sameString(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function sha256(s: string): Promise<string> {
  return toB64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}

async function makeAccount(email: string, password: string, now: Date): Promise<Account> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { email, salt: toB64(salt), hash: await derive(password, salt, kdfIterations), iterations: kdfIterations, sessionVersion: 1, createdAt: now.toISOString() };
}

const accounts = () => read<Account[]>(ACCOUNTS_KEY, []);
const findAccount = (email: string) => accounts().find((a) => a.email === email);
function saveAccount(a: Account) { write(ACCOUNTS_KEY, [...accounts().filter((x) => x.email !== a.email), a]); }

// ---------- session ----------
export function currentUser(): string | null {
  const s = read<Session | null>(SESSION_KEY, null);
  if (!s) return null;
  const a = findAccount(s.email);
  return a && a.sessionVersion === s.v ? a.email : null;
}
const startSession = (a: Account) => write(SESSION_KEY, { email: a.email, v: a.sessionVersion } satisfies Session);
export function signOut() { try { localStorage.removeItem(SESSION_KEY); } catch { /* already gone */ } }

// ---------- register / sign in ----------
export type AuthResult = { ok: true; email: string } | { ok: false; error: string };

export async function register(rawEmail: string, password: string, now: Date = new Date()): Promise<AuthResult> {
  const email = normaliseEmail(rawEmail);
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const problem = passwordProblem(password, email);
  if (problem) return { ok: false, error: problem };
  if (findAccount(email)) return { ok: false, error: "An account with this email already exists. Sign in or reset your password." };
  const account = await makeAccount(email, password, now);
  saveAccount(account);
  startSession(account);
  return { ok: true, email };
}

type Attempts = Record<string, number[]>;
const recentFails = (email: string, now: number) =>
  (read<Attempts>(ATTEMPTS_KEY, {})[email] ?? []).filter((t) => now - t < LOCKOUT_MINUTES * 60_000);
function recordFail(email: string, now: number) {
  const all = read<Attempts>(ATTEMPTS_KEY, {});
  write(ATTEMPTS_KEY, { ...all, [email]: [...recentFails(email, now), now] });
}
function clearFails(email: string) {
  const all = read<Attempts>(ATTEMPTS_KEY, {});
  delete all[email];
  write(ATTEMPTS_KEY, all);
}

const BAD_LOGIN = "That email and password do not match.";

export async function signIn(rawEmail: string, password: string, now: Date = new Date()): Promise<AuthResult> {
  const email = normaliseEmail(rawEmail);
  const t = now.getTime();
  if (recentFails(email, t).length >= MAX_FAILED_LOGINS)
    return { ok: false, error: `Too many attempts. Try again in ${LOCKOUT_MINUTES} minutes, or reset your password.` };
  const account = findAccount(email);
  // Hash even when the account does not exist so the response time does not reveal it.
  const salt = account ? fromB64(account.salt) : new Uint8Array(16);
  const hash = await derive(password, salt, account?.iterations ?? kdfIterations);
  if (!account || !sameString(hash, account.hash)) { recordFail(email, t); return { ok: false, error: BAD_LOGIN }; }
  clearFails(email);
  startSession(account);
  return { ok: true, email };
}

// ---------- password reset ----------
function resetLink(token: string): string {
  const base = typeof location !== "undefined" ? location.origin + location.pathname : "https://example.invalid/";
  return `${base}#/reset/${token}`;
}

/**
 * Always answers the same way, whether or not the email has an account, so the form cannot be used to
 * find out who is registered. Only the token's hash is stored; the token itself exists only in the email.
 */
export async function requestPasswordReset(rawEmail: string, now: Date = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = normaliseEmail(rawEmail);
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const t = now.getTime();
  const tokens = read<ResetToken[]>(RESETS_KEY, []).filter((r) => r.expiresAt > t - 3_600_000);
  const recent = tokens.filter((r) => r.email === email && t - r.requestedAt < 3_600_000);
  if (recent.length >= RESET_REQUESTS_PER_HOUR) return { ok: true }; // silently capped: still the same answer
  if (!findAccount(email)) return { ok: true };
  const token = toB64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  tokens.push({ tokenHash: await sha256(token), email, expiresAt: t + RESET_MINUTES * 60_000, requestedAt: t, used: false });
  write(RESETS_KEY, tokens);
  sendMail(passwordResetMail(email, resetLink(token), RESET_MINUTES), now);
  return { ok: true };
}

export type TokenStatus = "valid" | "invalid";

async function findToken(token: string, now: number): Promise<ResetToken | null> {
  const h = await sha256(token);
  const hit = read<ResetToken[]>(RESETS_KEY, []).find((r) => sameString(r.tokenHash, h));
  return hit && !hit.used && hit.expiresAt > now ? hit : null;
}

/** Expired, used and unknown links look the same on purpose. */
export async function checkResetToken(token: string, now: Date = new Date()): Promise<TokenStatus> {
  return (await findToken(token, now.getTime())) ? "valid" : "invalid";
}

export async function resetPassword(token: string, newPassword: string, now: Date = new Date()): Promise<AuthResult> {
  const hit = await findToken(token, now.getTime());
  if (!hit) return { ok: false, error: "This reset link is no longer valid. Ask for a new one." };
  const problem = passwordProblem(newPassword, hit.email);
  if (problem) return { ok: false, error: problem };
  const account = findAccount(hit.email);
  if (!account) return { ok: false, error: "This reset link is no longer valid. Ask for a new one." };
  const fresh = await makeAccount(hit.email, newPassword, new Date(account.createdAt));
  // Bumping the session version signs out every browser that was signed in with the old password.
  saveAccount({ ...fresh, sessionVersion: account.sessionVersion + 1 });
  write(RESETS_KEY, read<ResetToken[]>(RESETS_KEY, []).map((r) => (r.email === hit.email ? { ...r, used: true } : r)));
  clearFails(hit.email);
  sendMail(passwordChangedMail(hit.email), now);
  return { ok: true, email: hit.email };
}
