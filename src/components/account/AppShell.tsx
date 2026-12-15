"use client";
/** Frame for the account and history pages: browser-only rendering, language, account sync, back link and menu. */
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { detectLocale, i18n } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { ensureSettings, settings } from "@/lib/training/settings";
import { recoverInterrupted } from "@/lib/account/sync";
import AccountMenu from "./AccountMenu";
import { useAccountSession } from "./useAccount";

const subscribeNoop = () => () => {};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!isClient) return null;
  return <Shell>{children}</Shell>;
}

function Shell({ children }: { children: React.ReactNode }) {
  ensureSettings();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    recoverInterrupted();
    i18n.set(settings.lang ?? detectLocale(navigator.languages)).finally(() => setReady(true));
  }, []);
  useAccountSession();
  if (!ready) return null;
  return <Frame>{children}</Frame>;
}

function Frame({ children }: { children: React.ReactNode }) {
  const { m } = useI18n();
  return (
    <section id="setup" className="page">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
        <Link href="/" className="muted">{m.account.back}</Link>
        <AccountMenu />
      </div>
      {children}
    </section>
  );
}
