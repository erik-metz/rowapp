"use client";
/** Start-page user menu: sign-in link when signed out, otherwise the name with history, profile, data and sign-out. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { onSession } from "@/lib/account/sync";
import { useI18n } from "@/lib/i18n/useI18n";
import { useAccount } from "./useAccount";

export default function AccountMenu() {
  const { m } = useI18n();
  const a = m.account;
  const { user, profile } = useAccount();
  const router = useRouter();

  const signOut = async () => {
    await authClient.signOut();
    await onSession(null);
    router.push("/");
  };

  if (!user) {
    return (
      <div className="row account-menu">
        <Link className="chip" href="/history">{a.history}</Link>
        {user === null && <Link className="chip" href="/account/sign-in">{a.signIn}</Link>}
      </div>
    );
  }
  return (
    <details className="account-menu menu">
      <summary className="chip" title={a.signedInAs(user.email)}>{profile?.name || user.name || user.email}</summary>
      <div className="menu-list card">
        <Link href="/history">{a.history}</Link>
        <Link href="/account/profile">{a.profile}</Link>
        <Link href="/account/data">{a.myData}</Link>
        <button type="button" onClick={signOut}>{a.signOut}</button>
      </div>
    </details>
  );
}
