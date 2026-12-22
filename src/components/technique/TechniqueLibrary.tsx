"use client";
/** Technique library (Plan 10.4): every drill by category with its jargon name, the one-sentence explanation,
 *  how it is done, what to watch and what it is for, what it helps with, how it is measured and what the rowing machine needs for it. */
import { DRILL_CATEGORIES, DRILLS, drillStrokes, type Drill } from "@/lib/technique/catalog";
import { useI18n } from "@/lib/i18n/useI18n";
import type { Messages } from "@/lib/i18n";

function length(d: Drill, T: Messages["technique"]["ui"]): string {
  const f = d.format;
  if ("steps" in f) return T.length.steps(f.steps.length);
  if ("seconds" in f) return T.length.seconds(f.seconds);
  return T.length.strokes(drillStrokes(d)!);
}

export default function TechniqueLibrary() {
  const { m } = useI18n();
  const tt = m.technique, T = tt.ui;
  return (
    <div className="drill-lib" id="technique-library">
      <h1>{T.library}</h1>
      <p className="muted">{T.libraryIntro}</p>
      {DRILL_CATEGORIES.map((c) => (
        <div className="card" key={c} id={`cat-${c}`}>
          <h2>{T.categories[c]}</h2>
          {DRILLS.filter((d) => d.category === c && !d.stepOnly).map((d) => (
            <div className="drill-item" key={d.id} id={`drill-${d.id}`}>
              <b>{tt.names[d.id]}</b>
              <span className="muted"> · {length(d, T)}{d.level === "advanced" ? ` · ${T.levels.advanced}` : ""}{d.optIn ? ` · ${T.optInTag}` : ""}</span>
              <div>{tt.friendly.cues[d.id].cue}</div>
              <div><b>{T.guideLabels.how}:</b> {tt.guide[d.id].how}</div>
              <div><b>{T.guideLabels.focus}:</b> {tt.friendly.cues[d.id].remind} <b>{T.guideLabels.goal}:</b> {tt.guide[d.id].goal}</div>
              <div className="muted drill-meta">
                {d.issues.length > 0 && <>{T.helpsWith} {d.issues.map((k) => m.coach.issues[k].short).join(", ")} · </>}
                {T.measuredBy} {d.check ? T.checks[d.check.kind] : T.feelOnly} · {T.needs} {d.requires?.length ? d.requires.map((r) => T.requirements[r]).join(", ") : T.anyMachine}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
