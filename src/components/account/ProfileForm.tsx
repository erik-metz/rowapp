"use client";
/** Profile: a 4-step wizard after the first sign-in (name → body data → rowing experience and device → step test),
 *  afterwards one form with all fields. Everything is optional except the name. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DEVICE_TYPES, EXPERIENCE, profilePatch, type DeviceProfile } from "@/lib/account/schemas";
import { saveProfile } from "@/lib/account/sync";
import { applyProfileToSettings } from "@/lib/account/profileSettings";
import type { ProfileData } from "@/lib/server/store";
import { useI18n } from "@/lib/i18n/useI18n";
import { saveSettings, settings } from "@/lib/training/settings";
import { useAccount } from "./useAccount";

interface Form {
  name: string; birthYear: string; weightKg: string; heightCm: string; restingHr: string; maxHr: string;
  experience: string; device: DeviceProfile;
}

const str = (v: number | null | undefined) => (v == null ? "" : String(v));
const fromProfile = (p: ProfileData | null, fallbackName: string): Form => ({
  name: p?.name || fallbackName, birthYear: str(p?.birthYear), weightKg: str(p?.weightKg), heightCm: str(p?.heightCm),
  restingHr: str(p?.restingHr), maxHr: str(p?.maxHr), experience: p?.experience ?? "", device: (p?.device as DeviceProfile) ?? {},
});
const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
const intOrNull = (s: string) => { const n = numOrNull(s); return n == null ? null : Math.round(n); };

/** Form → API patch (validated with the same schema as the server). */
function toPatch(f: Form) {
  return {
    name: f.name.trim(), birthYear: intOrNull(f.birthYear), weightKg: numOrNull(f.weightKg), heightCm: numOrNull(f.heightCm),
    restingHr: intOrNull(f.restingHr), maxHr: intOrNull(f.maxHr),
    experience: f.experience ? (f.experience as (typeof EXPERIENCE)[number]) : null,
    device: Object.keys(f.device).length ? f.device : null,
  };
}

const STEPS = 4;

export default function ProfileForm() {
  const { m } = useI18n();
  const a = m.account;
  const router = useRouter();
  const { user, profile, ready } = useAccount();
  if (user === null) {
    return <div className="card"><p>{a.notSignedIn}</p><Link className="chip" href="/account/sign-in">{a.signIn}</Link></div>;
  }
  if (!user || !ready) return <p className="muted">{m.historyPage.loading}</p>;
  return <ProfileEditor key={user.id} initial={fromProfile(profile, user.name)} wizard={!profile?.onboarded} hasProfile={!!profile}
    onDone={() => router.push("/")} />;
}

function ProfileEditor({ initial, wizard, hasProfile, onDone }: { initial: Form; wizard: boolean; hasProfile: boolean; onDone: () => void }) {
  const { m } = useI18n();
  const a = m.account;
  const [f, setF] = useState<Form>(initial);
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(hasProfile);

  const set = (patch: Partial<Form>) => { setF({ ...f, ...patch }); setMsg(null); };
  const setDevice = (patch: Partial<DeviceProfile>) => set({ device: { ...f.device, ...patch } });

  const save = async (extra: Record<string, unknown> = {}): Promise<boolean> => {
    if (!f.name.trim()) { setMsg({ text: a.nameRequired, ok: false }); return false; }
    const fields = toPatch(f);
    const parsed = profilePatch.safeParse({ ...fields, ...extra });
    if (!parsed.success) { setMsg({ text: a.saveError, ok: false }); return false; }
    // experience, machine and heart-rate fields also drive technique drills and heart-rate zones
    if (applyProfileToSettings(parsed.data, settings)) saveSettings();
    const patch = { ...fields, ...extra, ...(created ? {} : { settings: { ...settings } }) };
    setBusy(true);
    const ok = await saveProfile(patch);
    setBusy(false);
    if (ok) setCreated(true);
    setMsg(ok ? { text: a.saved, ok: true } : { text: a.saveError, ok: false });
    return ok;
  };

  const age = f.birthYear ? new Date().getFullYear() - Number(f.birthYear) : null;
  const hrEstimate = age && age > 5 && age < 110 ? Math.round(208 - 0.7 * age) : null;

  const nameStep = (
    <>
      <label>{a.name}<input value={f.name} autoComplete="name" onChange={(e) => set({ name: e.target.value })} required /></label>
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>{a.nameHelp}</p>
    </>
  );
  const bodyStep = (
    <>
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>{a.bodyHelp}</p>
      <label>{a.birthYear}<input inputMode="numeric" value={f.birthYear} onChange={(e) => set({ birthYear: e.target.value })} /></label>
      <label>{a.weight}<input inputMode="decimal" value={f.weightKg} onChange={(e) => set({ weightKg: e.target.value })} /></label>
      <label>{a.height}<input inputMode="decimal" value={f.heightCm} onChange={(e) => set({ heightCm: e.target.value })} /></label>
      <label>{a.restingHr}<input inputMode="numeric" value={f.restingHr} onChange={(e) => set({ restingHr: e.target.value })} /></label>
      <label>{a.maxHr}<input inputMode="numeric" value={f.maxHr} placeholder={hrEstimate ? String(hrEstimate) : ""} onChange={(e) => set({ maxHr: e.target.value })} />
        {hrEstimate && <span style={{ fontSize: 13 }}>{a.maxHrEstimate(hrEstimate)}</span>}
      </label>
    </>
  );
  const rowingStep = (
    <>
      <label>{a.experience}
        <select value={f.experience} onChange={(e) => set({ experience: e.target.value })}>
          <option value="">–</option>
          {EXPERIENCE.map((x) => <option key={x} value={x}>{a.experiences[x]}</option>)}
        </select>
      </label>
      <h3 style={{ margin: "8px 0 0" }}>{a.device}</h3>
      <label>{a.deviceName}<input value={f.device.name ?? ""} onChange={(e) => setDevice({ name: e.target.value })} /></label>
      <label>{a.deviceType}
        <select value={f.device.type ?? ""} onChange={(e) => setDevice({ type: (e.target.value || undefined) as DeviceProfile["type"] })}>
          <option value="">–</option>
          {DEVICE_TYPES.map((x) => <option key={x} value={x}>{a.deviceTypes[x]}</option>)}
        </select>
      </label>
      <label className="check"><input type="checkbox" checked={!!f.device.adjustableStraps} onChange={(e) => setDevice({ adjustableStraps: e.target.checked })} /> {a.straps}</label>
      <label className="check"><input type="checkbox" checked={!!f.device.forceCurve} onChange={(e) => setDevice({ forceCurve: e.target.checked })} /> {a.forceCurve}</label>
    </>
  );

  const status = msg && <p className={msg.ok ? "muted" : "err"} role="status">{msg.text}</p>;

  if (!wizard) {
    return (
      <div className="card">
        <h2>{a.profile}</h2>
        <form className="form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          {nameStep}
          <h3 style={{ margin: "8px 0 0" }}>{a.stepBody}</h3>
          {bodyStep}
          <h3 style={{ margin: "8px 0 0" }}>{a.stepRowing}</h3>
          {rowingStep}
          {status}
          <button type="submit" className="primary" disabled={busy}>{a.save}</button>
        </form>
      </div>
    );
  }

  const titles = [a.stepName, a.stepBody, a.stepRowing, a.stepTest];
  const next = async () => { if (await save()) setStep(step + 1); };
  const finish = async (test: boolean) => {
    if (!(await save({ onboarded: true }))) return;
    if (test) { settings.mode = "test"; settings.amount = 0; saveSettings(); }
    onDone();
  };

  return (
    <div className="card">
      <p className="muted" style={{ margin: "0 0 4px", fontSize: 14 }}>{a.step(step + 1, STEPS)}</p>
      <h2>{titles[step]}</h2>
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (step < STEPS - 1) void next(); }}>
        {step === 0 && nameStep}
        {step === 1 && bodyStep}
        {step === 2 && rowingStep}
        {step === 3 && <p style={{ margin: 0 }}>{a.testText}</p>}
        {msg && !msg.ok && status}
        <div className="row">
          {step > 0 && <button type="button" onClick={() => setStep(step - 1)} disabled={busy}>{a.prev}</button>}
          {step > 0 && step < STEPS - 1 && <button type="button" onClick={() => setStep(step + 1)} disabled={busy}>{a.skip}</button>}
          {step < STEPS - 1 && <button type="submit" className="primary" disabled={busy}>{a.next}</button>}
          {step === STEPS - 1 && <>
            <button type="button" onClick={() => finish(false)} disabled={busy}>{a.testLater}</button>
            <button type="button" className="primary" onClick={() => finish(true)} disabled={busy}>{a.testNow}</button>
          </>}
        </div>
      </form>
    </div>
  );
}
