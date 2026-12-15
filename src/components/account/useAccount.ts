"use client";
import { useEffect, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth/client";
import { account, onSession } from "@/lib/account/sync";

/** Account state (user, profile, sync progress); re-renders on changes. */
export const useAccount = () => useSyncExternalStore(account.subscribe, account.get, account.get);

/** Feeds the auth session into the account sync. Mount once per page. */
export function useAccountSession() {
  const { data, isPending } = authClient.useSession();
  const u = data?.user;
  const id = u?.id ?? null, name = u?.name ?? "", email = u?.email ?? "";
  useEffect(() => {
    if (isPending) return;
    void onSession(id ? { id, name, email } : null);
  }, [isPending, id, name, email]);
}
