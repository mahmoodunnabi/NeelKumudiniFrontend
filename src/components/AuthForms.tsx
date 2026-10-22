import { useEffect, useState } from "react";
import { checkResetToken, register, requestPasswordReset, resetPassword, signIn, RESET_MINUTES, MIN_PASSWORD } from "../lib/auth";

type Done = (email: string) => void;

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return { busy, error, setError, run: async (fn: () => Promise<void>) => { if (busy) return; setBusy(true); setError(""); try { await fn(); } finally { setBusy(false); } } };
}

const Error_ = ({ msg }: { msg: string }) => (msg ? <p className="warn" role="alert">{msg}</p> : null);

export function SignIn({ onDone }: { onDone: Done }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const s = useSubmit();
  return (
    <section aria-labelledby="si-h">
      <h1 id="si-h">Sign in</h1>
      <p className="hint">You do not need an account to order. An account keeps your orders in one place.</p>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); s.run(async () => { const r = await signIn(email, password); if (r.ok) onDone(r.email); else s.setError(r.error); }); }}>
        <label className="field"><span>Email</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <Error_ msg={s.error} />
        <button className="btn primary" type="submit" disabled={s.busy}>{s.busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p><a href="#/forgot">Forgot your password?</a> · <a href="#/register">Create an account</a></p>
    </section>
  );
}

export function Register({ onDone }: { onDone: Done }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const s = useSubmit();
  return (
    <section aria-labelledby="rg-h">
      <h1 id="rg-h">Create an account</h1>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); s.run(async () => { const r = await register(email, password); if (r.ok) onDone(r.email); else s.setError(r.error); }); }}>
        <label className="field"><span>Email</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <small className="hint">At least {MIN_PASSWORD} characters.</small></label>
        <Error_ msg={s.error} />
        <button className="btn primary" type="submit" disabled={s.busy}>{s.busy ? "Creating…" : "Create account"}</button>
      </form>
      <p>Already have one? <a href="#/login">Sign in</a></p>
    </section>
  );
}

export function Forgot() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const s = useSubmit();
  if (sent) {
    return (
      <section aria-labelledby="fg-h">
        <h1 id="fg-h">Check your email</h1>
        <p role="status">If there is an account for <strong>{email.trim()}</strong>, we have sent a link to reset the password. It works once and expires in {RESET_MINUTES} minutes.</p>
        <p className="hint">Nothing there? Check spam, or <a href="#/forgot" onClick={() => setSent(false)}>try again</a>.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="fg-h">
      <h1 id="fg-h">Reset your password</h1>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); s.run(async () => { const r = await requestPasswordReset(email); if (r.ok) setSent(true); else s.setError(r.error); }); }}>
        <label className="field"><span>Email</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <Error_ msg={s.error} />
        <button className="btn primary" type="submit" disabled={s.busy}>Send reset link</button>
      </form>
      <p><a href="#/login">Back to sign in</a></p>
    </section>
  );
}

export function ResetPassword({ token, onDone }: { token: string; onDone: Done }) {
  const [status, setStatus] = useState<"checking" | "valid" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const s = useSubmit();
  useEffect(() => { let live = true; checkResetToken(token).then((r) => { if (live) setStatus(r); }); return () => { live = false; }; }, [token]);
  if (status === "checking") return <section><h1>Reset your password</h1><p role="status">Checking your link…</p></section>;
  if (status === "invalid") {
    return (
      <section aria-labelledby="rs-h">
        <h1 id="rs-h">This link no longer works</h1>
        <p>Reset links work once and expire after {RESET_MINUTES} minutes. <a href="#/forgot">Ask for a new one</a>.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="rs-h">
      <h1 id="rs-h">Choose a new password</h1>
      <form className="form" noValidate onSubmit={(e) => {
        e.preventDefault();
        s.run(async () => {
          if (password !== again) { s.setError("The two passwords do not match."); return; }
          const r = await resetPassword(token, password);
          if (r.ok) onDone(r.email); else s.setError(r.error);
        });
      }}>
        <label className="field"><span>New password</span><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <small className="hint">At least {MIN_PASSWORD} characters.</small></label>
        <label className="field"><span>Type it again</span><input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
        <Error_ msg={s.error} />
        <button className="btn primary" type="submit" disabled={s.busy}>Save new password</button>
      </form>
    </section>
  );
}
