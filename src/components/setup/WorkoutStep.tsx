"use client";
/** Step 2: workout mode as large cards, the amount as chips (or a custom value), intensity as a segmented control,
 *  and the plan preview. */
import { clamp } from "@/lib/format";
import { useI18n } from "@/lib/i18n/useI18n";
import { AMOUNTS, type Intensity, type Mode } from "@/lib/training/plan";
import { settings, type Settings } from "@/lib/training/settings";
import { IconBolt, IconClock, IconFlag } from "./icons";
import PlanPreview from "./PlanPreview";
import { onEnter, Segmented, Step } from "./ui";

const MODES: { mode: Mode; icon: React.ReactNode }[] = [
  { mode: "time", icon: <IconClock /> },
  { mode: "dist", icon: <IconFlag /> },
  { mode: "test", icon: <IconBolt /> },
];
const INTENSITIES: Intensity[] = ["easy", "mod", "hard"];

export default function WorkoutStep({ n, update }: { n: number; update: (patch: Partial<Settings>) => void }) {
  const { m, fmt } = useI18n();
  const S = m.start;
  const isTest = settings.mode === "test";
  const amounts = isTest ? [] : AMOUNTS[settings.mode as "time" | "dist"];
  const custom = !isTest && !amounts.includes(settings.amount);

  const setMode = (mode: Mode) => update({ mode, amount: mode === "time" ? 30 : mode === "dist" ? 2000 : 0 });
  const commitAmount = (raw: string) => {
    const v = Math.round(+raw);
    if (v > 0) update({ amount: settings.mode === "time" ? clamp(v, 3, 240) : clamp(v, 200, 100000) });
  };

  return (
    <Step n={n} title={m.setup.workout} id="step-workout">
      <div className="card st-workout">
        <div className="st-modes" role="radiogroup" aria-label={m.setup.workout}>
          {MODES.map(({ mode, icon }) => (
            <button key={mode} type="button" role="radio" aria-checked={settings.mode === mode} id={`mode-${mode}`}
              className={"st-mode" + (settings.mode === mode ? " on" : "")} onClick={() => setMode(mode)}>
              <span className="st-mode-icon" aria-hidden>{icon}</span>
              <b>{S.modes[mode].name}</b>
              <span>{S.modes[mode].text}</span>
            </button>
          ))}
        </div>

        {!isTest && (
          <div className="st-row2">
            <div className="st-field">
              <div className="st-field-head"><span>{settings.mode === "time" ? S.duration : S.distance}</span></div>
              <div className="st-chips" id="amount-chips">
                {amounts.map((a) => (
                  <button key={a} type="button" className={"chip" + (a === settings.amount ? " on" : "")} aria-pressed={a === settings.amount}
                    onClick={() => update({ amount: a })}>
                    {settings.mode === "time" ? m.planLabel.minutes(a) : fmt.dist(a)}
                  </button>
                ))}
                <span className={"st-custom" + (custom ? " on" : "")}>
                  <input
                    id="amount-custom" className="num" type="number" min={1} step={1} inputMode="numeric"
                    title={m.setup.customValue} aria-label={m.setup.customValue} placeholder={S.custom}
                    key={`${settings.mode}|${settings.amount}`}
                    defaultValue={custom ? settings.amount : ""}
                    onBlur={(e) => commitAmount(e.currentTarget.value)} onKeyDown={onEnter(commitAmount)}
                  />
                  <span id="amount-unit" className="muted">{settings.mode === "time" ? m.setup.minutes : m.setup.metres}</span>
                </span>
              </div>
            </div>
            <div className="st-field">
              <div className="st-field-head"><span>{S.intensity}</span></div>
              <Segmented id="intens-row" label={S.intensity} value={settings.intensity}
                options={INTENSITIES.map((k) => ({ value: k, label: m.intensity[k].name }))}
                onChange={(k) => update({ intensity: k })} />
              <p className="st-hint">{m.intensity[settings.intensity].text}</p>
            </div>
          </div>
        )}

        <PlanPreview />
      </div>
    </Step>
  );
}
