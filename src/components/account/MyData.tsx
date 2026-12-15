"use client";
/** "My data": JSON export and account deletion (plan 2, privacy). */
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { accountDeleted, api } from "@/lib/account/sync";
import { history, tests } from "@/lib/training/history";
import { useI18n } from "@/lib/i18n/useI18n";
import { useAccount } from "./useAccount";

export default function MyData() {
  const { m } = useI18n();
  const a = m.account;
  const { user } = useAccount();
  const [state, setState] = useState<"idle" | "busy" | "deleted" | "error">("idle");
  const local = (
    <div className="card">
      <h2>{a.localTitle}</h2>
      <p style={{ margin: 0 }}>{a.localText(history().length, tests().length)}</p>
    </div>
  );

  if (state === "deleted") return <><div className="card"><p>{a.deleted}</p><Link className="chip" href="/">{a.back}</Link></div>{local}</>;
  if (user === null) return <><div className="card"><p>{a.notSignedIn}</p><Link className="chip" href="/account/sign-in">{a.signIn}</Link></div>{local}</>;
  if (!user) return <p className="muted">{m.historyPage.loading}</p>;

  const remove = async () => {
    if (!window.confirm(a.deleteConfirm)) return;
    setState("busy");
    const r = await api("/api/account", { method: "DELETE" });
    if (!r.ok) { setState("error"); return; }
    await authClient.signOut().catch(() => {}); // clears the session cookies
    accountDeleted(); setState("deleted");
  };

  return (
    <>
      <h1 style={{ fontSize: 28 }}>{a.dataTitle}</h1>
      <div className="card">
        <h2>{a.exportTitle}</h2>
        <p style={{ marginTop: 0 }}>{a.exportText}</p>
        <a className="chip" href="/api/export" download style={{ textDecoration: "none", color: "inherit", display: "inline-block" }}>{a.exportBtn}</a>
      </div>
      <div className="card">
        <h2>{a.deleteTitle}</h2>
        <p style={{ marginTop: 0 }}>{a.deleteText}</p>
        {state === "error" && <p className="err">{a.saveError}</p>}
        <button type="button" className="danger" onClick={remove} disabled={state === "busy"}>{state === "busy" ? a.working : a.deleteBtn}</button>
      </div>
      {local}
    </>
  );
}
