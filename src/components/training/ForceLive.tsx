"use client";
/** Simplified force display (Plan 5): green target area, the last stroke as a line, legs | back | arms as three
 *  colored fields (orange = the fault, green = clean), the technique score and at most one short cue.
 *  Redrawn when a new stroke curve arrives, and after every impulse of the drive with the RowApp Sensor (live). */
import { useEffect, useRef } from "react";
import { targetMean } from "@/lib/analysis/curve";
import { forces } from "@/lib/session";
import { targetPeakFor } from "@/lib/ui/forceChart";
import { drawForceLive } from "@/lib/ui/forceLive";
import { forceFields } from "@/lib/ui/viewModel";
import { useI18n } from "@/lib/i18n/useI18n";
import { setText, useCanvas, type Register } from "./frame";

export default function ForceLive({ register }: { register: Register }) {
  const { m } = useI18n();
  const { ref, view: canvas } = useCanvas();
  const score = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const last = useRef<{ curve: number[] | null; key: string }>({ curve: null, key: "" });

  useEffect(() => register((f) => {
    const view = canvas.current;
    const done = forces.list[forces.list.length - 1] ?? null, live = forces.live;
    const curve = live && live.length >= 2 ? live : done;
    const tp = f.tg.power ? Math.round(targetPeakFor(f.tg.watt, f.tg.spm, f.s.strokeLen, targetMean())) : null;
    const key = `${tp}|${f.scale}`;
    if (!view.dirty && curve === last.current.curve && key === last.current.key) return;
    last.current = { curve, key };
    view.dirty = false;
    const a = done ? forces.analyses[forces.analyses.length - 1] : null;
    const r = f.m.chart.regions;
    const growing = curve !== done;
    drawForceLive(view, { curve, targetPeak: tp, fields: forceFields(growing ? null : a), labels: { legs: r.legs, back: r.back, arms: r.arms },
      expected: growing ? done?.length ?? 24 : undefined }, f.scale);
    setText(score.current, a ? String(a.score) : "–");
    setText(cue.current, a && a.issues.length ? f.m.coach.issues[a.issues[0]].short : "");
  }), [register, canvas]);

  return (
    <div className="nv-panel nv-force">
      <div className="nv-force-head">
        <div className="nv-force-score" ref={score}>–</div>
        <div className="nv-label">{m.view.technique}</div>
        <div className="nv-force-cue" ref={cue} />
      </div>
      <canvas ref={ref} />
    </div>
  );
}
