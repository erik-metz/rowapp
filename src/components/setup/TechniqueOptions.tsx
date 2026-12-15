"use client";
/** Options › Technique (Plan 10): drills on/off, how often, level, how they are picked (incl. choose myself),
 *  the build-up warm-up, rowing experience and the rowing machine. Hidden for the fitness test. */
import Link from "next/link";
import { useI18n } from "@/lib/i18n/useI18n";
import { settings, type Settings } from "@/lib/training/settings";
import { ble } from "@/lib/ble/esp";
import { dev, forces } from "@/lib/session";
import { EXPERIENCES, experienceDefaults, FREQUENCIES, LEVELS, ROWER_TYPES, SELECT_MODES, type Experience, type TechniqueSettings } from "@/lib/technique/settings";
import { DRILL_CATEGORIES, DRILLS, type DrillId } from "@/lib/technique/catalog";
import { IconTarget } from "./icons";
import { Field, OptionGroup, Segmented, Toggle } from "./ui";

export default function TechniqueOptions({ update }: { update: (patch: Partial<Settings>) => void }) {
  const { m } = useI18n();
  const T = m.technique.ui, S = m.start;
  const t = settings.technique, d = settings.device;
  const setT = (patch: Partial<TechniqueSettings>) => update({ technique: { ...t, ...patch } });
  const curves = dev.source === "sim" || ble.forceCurve || forces.list.length > 0;
  const summary = [t.on ? S.techOn(T.freq[t.freq], T.selects[t.select]) : S.techOff, t.warmup ? S.warmupOn : ""].filter(Boolean).join(" · ");

  return (
    <OptionGroup id="opt-technique" icon={<IconTarget />} title={T.title} summary={summary}>
      <Toggle id="opt-tech" checked={t.on} onChange={(on) => setT({ on })} hint={T.includeNote}>{T.include}</Toggle>
      {t.on && (
        <div className="st-grid2">
          <Field label={S.labels.frequency}>
            <Segmented id="tech-freq" label={S.labels.frequency} value={t.freq}
              options={FREQUENCIES.map((f) => ({ value: f, label: T.freq[f] }))} onChange={(f) => setT({ freq: f })} />
          </Field>
          <Field label={S.labels.level}>
            <Segmented id="tech-level" label={S.labels.level} value={t.level}
              options={LEVELS.map((l) => ({ value: l, label: T.levels[l] }))} onChange={(l) => setT({ level: l })} />
          </Field>
        </div>
      )}
      {t.on && t.level === "advanced" && (
        <Toggle id="opt-tech-optin" checked={t.optIn} onChange={(on) => setT({ optIn: on })}>{T.optIn}</Toggle>
      )}
      {t.on && <DrillChoice t={t} setT={setT} />}
      <Toggle id="opt-tech-warmup" checked={t.warmup} onChange={(on) => setT({ warmup: on })} hint={S.warmupHint}>{S.warmup}</Toggle>
      {t.warmup && (
        <Field label={S.labels.warmupLen}>
          <Segmented id="tech-warmup-len" label={S.labels.warmupLen} value={t.warmupLen}
            options={(["short", "normal"] as const).map((l) => ({ value: l, label: T.warmupLens[l] }))} onChange={(l) => setT({ warmupLen: l })} />
        </Field>
      )}
      <div className="st-grid2">
        <Field label={S.labels.experience} htmlFor="tech-experience">
          <select id="tech-experience" className="st-select" value={settings.experience ?? ""}
            onChange={(e) => { const x = e.target.value as Experience; update({ experience: x, technique: experienceDefaults(x) }); }}>
            {settings.experience === undefined && <option value="">–</option>}
            {EXPERIENCES.map((x) => <option key={x} value={x}>{T.experiences[x]}</option>)}
          </select>
        </Field>
        <Field label={S.labels.device} htmlFor="tech-device" hint={curves ? T.forceCurve.yes : T.forceCurve.no}>
          <select id="tech-device" className="st-select" value={d.type} onChange={(e) => update({ device: { ...d, type: e.target.value as typeof d.type } })}>
            {ROWER_TYPES.map((x) => <option key={x} value={x}>{T.deviceTypes[x]}</option>)}
          </select>
        </Field>
      </div>
      <Toggle id="opt-straps" checked={d.straps} onChange={(on) => update({ device: { ...d, straps: on } })}>{T.straps}</Toggle>
      <p className="st-link"><Link id="tech-library-link" href="/technique">{T.library} →</Link></p>
    </OptionGroup>
  );
}

/** Plan 10.3/10.4: how drills are picked, and for "choose myself" the drills by category. */
function DrillChoice({ t, setT }: { t: TechniqueSettings; setT: (patch: Partial<TechniqueSettings>) => void }) {
  const { m } = useI18n();
  const T = m.technique.ui, S = m.start;
  const toggle = (id: DrillId, on: boolean) => setT({ chosen: on ? [...t.chosen, id] : t.chosen.filter((x) => x !== id) });
  return (
    <div id="tech-select">
      <Field label={S.labels.select} hint={T.selectNotes[t.select]}>
        <Segmented id="tech-select-mode" label={S.labels.select} value={t.select} wrap
          options={SELECT_MODES.map((x) => ({ value: x, label: T.selects[x] }))} onChange={(x) => setT({ select: x })} />
      </Field>
      {t.select === "choose" && (
        <div className="drill-choice">
          <p className="st-hint">{t.chosen.length ? T.chosen(t.chosen.length) : T.chooseNone}</p>
          {DRILL_CATEGORIES.map((c) => (
            <details key={c}>
              <summary>{T.categories[c]} ({DRILLS.filter((d) => d.category === c && !d.stepOnly && t.chosen.includes(d.id)).length})</summary>
              {DRILLS.filter((d) => d.category === c && !d.stepOnly).map((d) => (
                <label key={d.id} className="drill-option">
                  <input type="checkbox" checked={t.chosen.includes(d.id)} onChange={(e) => toggle(d.id, e.target.checked)} />
                  <span>
                    <b>{m.technique.names[d.id]}</b>
                    {d.level === "advanced" && <span className="muted"> · {T.levels.advanced}</span>}
                    <span className="muted"> – {m.technique.friendly.cues[d.id].cue}</span>
                  </span>
                </label>
              ))}
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
