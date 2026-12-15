"use client";
/** Options › Power and heart rate: steady power (all targets derive from it), maximum heart rate and birth year. */
import { useI18n } from "@/lib/i18n/useI18n";
import { maxHrFrom, validBirthYear, validMaxHr } from "@/lib/training/heartRate";
import { saveSettings, settings, type Settings } from "@/lib/training/settings";
import { IconGauge } from "./icons";
import { Field, onEnter, OptionGroup } from "./ui";

/** Set or (with an empty field) clear a heart-rate setting. */
function saveHrSetting(k: "hrMax" | "birthYear", v: number | undefined) {
  if (v === undefined) delete settings[k]; else settings[k] = v;
  saveSettings();
}

export default function PowerOptions({ update, refresh }: { update: (patch: Partial<Settings>) => void; refresh: () => void }) {
  const { m } = useI18n();
  const H = m.heartRate, S = m.start;

  const commitRef = (raw: string) => {
    const v = +raw;
    if (v >= 10 && v <= 400) update({ ref: Math.round(v), refSet: true });
  };
  const setField = (k: "hrMax" | "birthYear", v: number | undefined) => { saveHrSetting(k, v); refresh(); };
  const commitMax = (raw: string) => {
    const v = Math.round(+raw);
    if (raw.trim() === "") setField("hrMax", undefined); else if (validMaxHr(v)) setField("hrMax", v);
  };
  const commitYear = (raw: string) => {
    const v = Math.round(+raw);
    if (raw.trim() === "") setField("birthYear", undefined); else if (validBirthYear(v)) setField("birthYear", v);
  };

  const max = maxHrFrom(settings);
  const summary = [S.steady(settings.ref), max ? S.maxHr(max.value) : ""].filter(Boolean).join(" · ");

  return (
    <OptionGroup id="opt-power" icon={<IconGauge />} title={S.groups.power} summary={summary}>
      <Field label={S.labels.steadyPower} htmlFor="ref-power" hint={S.refHint}>
        <span className="st-unit">
          <input id="ref-power" className="num" type="number" min={10} max={400} step={5} inputMode="numeric"
            key={settings.ref} defaultValue={settings.ref}
            onBlur={(e) => commitRef(e.currentTarget.value)} onKeyDown={onEnter(commitRef)} />
          <span className="muted">W</span>
        </span>
      </Field>
      <div className="st-grid2">
        <Field label={H.maxHr} htmlFor="hr-max">
          <span className="st-unit">
            <input id="hr-max" className="num" type="number" min={120} max={230} step={1} inputMode="numeric"
              key={`max|${settings.hrMax ?? ""}`} defaultValue={settings.hrMax ?? ""} placeholder={max?.source === "estimated" ? String(max.value) : ""}
              onBlur={(e) => commitMax(e.currentTarget.value)} onKeyDown={onEnter(commitMax)} />
            <span className="muted">{H.bpm}</span>
          </span>
        </Field>
        <Field label={H.birthYear} htmlFor="hr-birth">
          <input id="hr-birth" className="num" type="number" min={1920} max={new Date().getFullYear() - 5} step={1} inputMode="numeric"
            key={`year|${settings.birthYear ?? ""}`} defaultValue={settings.birthYear ?? ""}
            onBlur={(e) => commitYear(e.currentTarget.value)} onKeyDown={onEnter(commitYear)} />
        </Field>
      </div>
      <p className="st-hint" id="hr-max-note">{max ? (max.source === "set" ? H.maxSet(max.value) : H.maxEstimated(max.value)) : H.noMax}</p>
    </OptionGroup>
  );
}
