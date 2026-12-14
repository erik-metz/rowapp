"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function LoginTest() {
  const { data: session, isPending } = authClient.useSession();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [msg, setMsg] = useState("");
  const [server, setServer] = useState("");

  const run = async (f: () => Promise<{ error?: { message?: string } | null }>) => {
    setMsg("…");
    try {
      const { error } = await f();
      setMsg(error ? `Fehler: ${error.message ?? "unbekannt"}` : "ok");
    } catch (e) { setMsg(`Fehler: ${(e as Error).message}`); }
  };
  const checkServer = async () => {
    const r = await fetch("/api/me", { cache: "no-store" });
    setServer(`${r.status} ${await r.text()}`);
  };

  return (
    <section id="setup">
      <h1>Login-Test</h1>
      <div className="sub">Neon Auth – nur zum Prüfen. Anmeldeseite und Profil folgen in Plan 2.</div>
      <div className="card">
        <h2>Sitzung</h2>
        <p>{isPending ? "lädt …" : session?.user ? `angemeldet als ${session.user.name || session.user.email}` : "nicht angemeldet"}</p>
        <div className="row">
          <button onClick={checkServer}>Server fragen (/api/me)</button>
          {session?.user && <button onClick={() => run(() => authClient.signOut())}>Abmelden</button>}
          <span className="muted">{server}</span>
        </div>
      </div>
      {!session?.user && (
        <div className="card">
          <h2>Anmelden</h2>
          <div className="row" style={{ marginBottom: 12 }}>
            <button className="primary" onClick={() => run(() => authClient.signIn.social({ provider: "google", callbackURL: "/login-test" }))}>Mit Google anmelden</button>
          </div>
          <div className="row">
            <input className="num" style={{ width: 160 }} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="num" style={{ width: 220 }} placeholder="E-Mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className="num" style={{ width: 160 }} placeholder="Passwort" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button onClick={() => run(() => authClient.signUp.email({ name: form.name || form.email, email: form.email, password: form.password }))}>Registrieren</button>
            <button onClick={() => run(() => authClient.signIn.email({ email: form.email, password: form.password }))}>Anmelden</button>
          </div>
        </div>
      )}
      <p className="muted">{msg}</p>
    </section>
  );
}
