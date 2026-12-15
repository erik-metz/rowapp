"use client";
/** Sign-in / sign-up with Google or email and password (Neon Auth). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import type { Messages } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { useAccount } from "./useAccount";

type Mode = "signIn" | "signUp";
interface AuthError { code?: string; message?: string; status?: number }

/** Better Auth error → text in the active language. */
export function authErrorText(e: AuthError, m: Messages): string {
  // the wrapper does not always keep Better Auth's code, so match code and message (normalised to UPPER_SNAKE)
  const code = `${e.code ?? ""} ${e.message ?? ""}`.toUpperCase().replace(/[^A-Z]+/g, "_");
  if (/INVALID_EMAIL_OR_PASSWORD|INVALID_PASSWORD|INVALID_CREDENTIALS/.test(code) || e.status === 401) return m.account.errInvalid;
  if (/ALREADY_EXISTS/.test(code)) return m.account.errExists;
  if (/PASSWORD_TOO_SHORT/.test(code)) return m.account.errPassword;
  return m.account.errGeneric(e.message || code || String(e.status ?? ""));
}

export default function AuthForm({ mode: initial }: { mode: Mode }) {
  const { m } = useI18n();
  const a = m.account;
  const router = useRouter();
  const { user } = useAccount();
  const [mode, setMode] = useState<Mode>(initial);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user) {
    return (
      <div className="card">
        <p>{a.signedInAs(user.name || user.email)}</p>
        <Link className="chip" href="/">{a.back}</Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "signUp" && form.password.length < 8) { setError(a.errPassword); return; }
    setBusy(true); setError("");
    try {
      const { error: err } = mode === "signUp"
        ? await authClient.signUp.email({ name: form.name.trim() || form.email, email: form.email.trim(), password: form.password })
        : await authClient.signIn.email({ email: form.email.trim(), password: form.password });
      if (err) { setError(authErrorText(err, m)); return; }
      router.push(mode === "signUp" ? "/account/profile" : "/");
    } catch (x) {
      setError(authErrorText(x as AuthError, m));
    } finally { setBusy(false); }
  };

  const google = async () => {
    setBusy(true); setError("");
    try {
      // TODO(production): Google uses Neon's shared development keys; set your own OAuth client before launch
      // (see docs/accounts.md). Apple sign-in needs a Services ID + key and is not enabled yet.
      const { error: err } = await authClient.signIn.social({ provider: "google", callbackURL: "/" });
      if (err) setError(authErrorText(err, m));
    } catch (x) {
      setError(authErrorText(x as AuthError, m));
    } finally { setBusy(false); }
  };

  return (
    <div className="card">
      <h1 style={{ fontSize: 26, margin: "0 0 8px" }}>{mode === "signUp" ? a.signUpTitle : a.signInTitle}</h1>
      <p className="muted" style={{ marginTop: 0 }}>{a.intro}</p>
      <form className="form" onSubmit={submit}>
        <button type="button" className="btn-google" onClick={google} disabled={busy}>{a.google}</button>
        <div className="sep">{a.or}</div>
        {mode === "signUp" && (
          <label>{a.name}<input name="name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
        )}
        <label>{a.email}<input name="email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        <label>{a.password}
          <input name="password" type="password" autoComplete={mode === "signUp" ? "new-password" : "current-password"} minLength={mode === "signUp" ? 8 : undefined}
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          {mode === "signUp" && <span style={{ fontSize: 13 }}>{a.passwordHint}</span>}
        </label>
        {error && <p className="err" role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>{busy ? a.working : mode === "signUp" ? a.signUp : a.signIn}</button>
      </form>
      <p className="row" style={{ marginTop: 16 }}>
        <span className="muted">{mode === "signUp" ? a.haveAccount : a.noAccount}</span>
        <button type="button" className="chip" onClick={() => { setMode(mode === "signUp" ? "signIn" : "signUp"); setError(""); }}>
          {mode === "signUp" ? a.signIn : a.signUp}
        </button>
      </p>
      <p><Link href="/" className="muted">{a.withoutAccount}</Link></p>
    </div>
  );
}
