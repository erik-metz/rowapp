"use client";
/** Start-page notice: upload progress of the local history, or a hint to complete the profile. */
import Link from "next/link";
import { useI18n } from "@/lib/i18n/useI18n";
import { useAccount } from "./useAccount";

export default function AccountNotice() {
  const { m } = useI18n();
  const a = m.account;
  const { user, profile, ready, upload } = useAccount();
  if (upload) return <div className="card"><p style={{ margin: 0 }}>{a.uploading(upload.done, upload.total)}</p></div>;
  if (!user || !ready || profile?.onboarded) return null;
  return (
    <div className="card">
      <h2>{a.completeProfile}</h2>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span>{a.completeProfileText}</span>
        <Link className="chip" href="/account/profile" style={{ textDecoration: "none", color: "inherit" }}>{a.completeProfile}</Link>
      </div>
    </div>
  );
}
