import {
  LOCKOUT_MINUTES, MAX_FAILED_LOGINS, RESET_MINUTES, RESET_REQUESTS_PER_HOUR,
  checkResetToken, currentUser, register, requestPasswordReset, resetPassword, signIn, signOut,
} from "./auth";
import { readOutbox } from "./email";

const t0 = new Date("2026-10-22T04:00:00Z");
const minutes = (n: number) => new Date(t0.getTime() + n * 60_000);

/** Pull the token out of the link in the newest email, the way a shopper clicking it would. */
function tokenFromLatestMail(): string {
  const m = /#\/reset\/([A-Za-z0-9_-]+)/.exec(readOutbox()[0].text);
  if (!m) throw new Error("no reset link in the latest mail");
  return m[1];
}

async function account(email = "nila@example.com", pw = "first-password") {
  const r = await register(email, pw, t0);
  expect(r.ok).toBe(true);
  signOut();
  return { email, pw };
}

describe("register and sign in", () => {
  it("registers, signs in, and rejects bad input", async () => {
    expect(await register("nope", "long-enough-pw")).toMatchObject({ ok: false });
    expect(await register("a@b.co", "short")).toMatchObject({ ok: false });
    expect(await register("a@b.co", "A@B.CO")).toMatchObject({ ok: false }); // password equals email
    const { email, pw } = await account();
    expect(currentUser()).toBeNull();
    expect(await signIn(email.toUpperCase(), pw)).toEqual({ ok: true, email });
    expect(currentUser()).toBe(email);
  });

  it("refuses a second account for the same email, ignoring case", async () => {
    await account("nila@example.com");
    expect(await register("NILA@example.com", "another-password")).toMatchObject({ ok: false });
  });

  it("gives the same error for a wrong password and an unknown email", async () => {
    const { email } = await account();
    const wrong = await signIn(email, "not-the-password");
    const unknown = await signIn("nobody@example.com", "not-the-password");
    expect(wrong).toEqual(unknown);
  });

  it("never stores the password", async () => {
    await account("nila@example.com", "super-secret-pass");
    expect(JSON.stringify({ ...localStorage })).not.toContain("super-secret-pass");
  });

  it(`locks sign-in for ${LOCKOUT_MINUTES} minutes after ${MAX_FAILED_LOGINS} wrong passwords, even for the right one`, async () => {
    const { email, pw } = await account();
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) await signIn(email, "wrong-" + i, minutes(i));
    expect(await signIn(email, pw, minutes(6))).toMatchObject({ ok: false, error: expect.stringContaining("Too many") });
    expect(await signIn(email, pw, minutes(LOCKOUT_MINUTES + 6))).toMatchObject({ ok: true });
  });
});

describe("password reset", () => {
  it("emails a link for a real account and tells nobody anything different for a fake one", async () => {
    const { email } = await account();
    const real = await requestPasswordReset(email, t0);
    const outboxAfterReal = readOutbox().length;
    const fake = await requestPasswordReset("ghost@example.com", t0);
    expect(real).toEqual({ ok: true });
    expect(fake).toEqual(real);
    expect(outboxAfterReal).toBe(1);
    expect(readOutbox()).toHaveLength(1); // nothing sent to the fake address
    expect(readOutbox()[0].to).toBe(email);
  });

  it("stores only a hash of the token, never the token", async () => {
    const { email } = await account();
    await requestPasswordReset(email, t0);
    const token = tokenFromLatestMail();
    expect(token.length).toBeGreaterThan(30);
    expect(localStorage.getItem("nk.resets.v1")).not.toContain(token);
  });

  it("changes the password, so the old one stops working and the new one works", async () => {
    const { email, pw } = await account();
    await requestPasswordReset(email, t0);
    const token = tokenFromLatestMail();
    expect(await checkResetToken(token, minutes(5))).toBe("valid");
    expect(await resetPassword(token, "brand-new-password", minutes(5))).toEqual({ ok: true, email });
    expect(await signIn(email, pw, minutes(6))).toMatchObject({ ok: false });
    expect(await signIn(email, "brand-new-password", minutes(6))).toMatchObject({ ok: true });
    expect(readOutbox()[0].subject).toMatch(/password was changed/);
  });

  it("works once only", async () => {
    const { email } = await account();
    await requestPasswordReset(email, t0);
    const token = tokenFromLatestMail();
    expect((await resetPassword(token, "brand-new-password", minutes(1))).ok).toBe(true);
    expect(await checkResetToken(token, minutes(2))).toBe("invalid");
    expect(await resetPassword(token, "yet-another-password", minutes(2))).toMatchObject({ ok: false });
  });

  it(`expires after ${RESET_MINUTES} minutes`, async () => {
    const { email } = await account();
    await requestPasswordReset(email, t0);
    const token = tokenFromLatestMail();
    expect(await checkResetToken(token, minutes(RESET_MINUTES - 1))).toBe("valid");
    expect(await checkResetToken(token, minutes(RESET_MINUTES + 1))).toBe("invalid");
    expect(await resetPassword(token, "brand-new-password", minutes(RESET_MINUTES + 1))).toMatchObject({ ok: false });
  });

  it("a weak new password is refused and the link stays usable", async () => {
    const { email } = await account();
    await requestPasswordReset(email, t0);
    const token = tokenFromLatestMail();
    expect(await resetPassword(token, "short", minutes(1))).toMatchObject({ ok: false });
    expect(await resetPassword(token, "good-new-password", minutes(2))).toMatchObject({ ok: true });
  });

  it("rejects made-up and altered tokens", async () => {
    const { email } = await account();
    await requestPasswordReset(email, t0);
    const token = tokenFromLatestMail();
    expect(await checkResetToken("totally-made-up-token", minutes(1))).toBe("invalid");
    expect(await checkResetToken(token.slice(0, -1) + (token.endsWith("A") ? "B" : "A"), minutes(1))).toBe("invalid");
  });

  it("a newer request does not break an older unused link, but using one retires them all", async () => {
    const { email } = await account();
    await requestPasswordReset(email, t0);
    const first = tokenFromLatestMail();
    await requestPasswordReset(email, minutes(1));
    const second = tokenFromLatestMail();
    expect(second).not.toBe(first);
    expect(await checkResetToken(first, minutes(2))).toBe("valid");
    await resetPassword(second, "brand-new-password", minutes(2));
    expect(await checkResetToken(first, minutes(3))).toBe("invalid");
  });

  it(`sends at most ${RESET_REQUESTS_PER_HOUR} reset emails an hour for one address, still answering the same`, async () => {
    const { email } = await account();
    for (let i = 0; i < RESET_REQUESTS_PER_HOUR + 3; i++) expect(await requestPasswordReset(email, minutes(i))).toEqual({ ok: true });
    expect(readOutbox()).toHaveLength(RESET_REQUESTS_PER_HOUR);
    await requestPasswordReset(email, minutes(61));
    expect(readOutbox()).toHaveLength(RESET_REQUESTS_PER_HOUR + 1);
  });

  it("signs out every session that was open with the old password", async () => {
    const { email, pw } = await account();
    await signIn(email, pw, t0);
    expect(currentUser()).toBe(email);
    await requestPasswordReset(email, minutes(1));
    await resetPassword(tokenFromLatestMail(), "brand-new-password", minutes(2));
    expect(currentUser()).toBeNull();
  });

  it("a successful reset also clears a sign-in lockout", async () => {
    const { email } = await account();
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) await signIn(email, "wrong-" + i, minutes(i));
    await requestPasswordReset(email, minutes(6));
    await resetPassword(tokenFromLatestMail(), "brand-new-password", minutes(7));
    expect(await signIn(email, "brand-new-password", minutes(8))).toMatchObject({ ok: true });
  });
});
