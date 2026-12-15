"use client";
/** Arc gauge for watts or stroke rate (Plan 5): green target range, needle for the actual value, the number in the
 *  middle. The value changes once per stroke; the needle eases towards it. */
import { useEffect, useRef } from "react";
import { drawGauge, gaugeGeometry } from "@/lib/ui/gauge";
import { gaugeRange, inBand, StrokeLatch, targetBands } from "@/lib/ui/viewModel";
import { px, type Tone } from "@/lib/ui/viewStyle";
import { setText, useCanvas, type Register } from "./frame";

export default function Gauge({ kind, label, register }: { kind: "power" | "rate"; label: string; register: Register }) {
  const { ref, view: canvas } = useCanvas();
  const val = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);
  const st = useRef({ latch: new StrokeLatch({ v: 0, tone: "neutral" as Tone }), shown: 0, lastT: 0, key: "" });

  useEffect(() => register((f) => {
    const view = canvas.current;
    const s = st.current;
    const tgt = kind === "power" ? f.tg.watt : f.tg.spm;
    const bands = targetBands(f.info.seg.kind, f.tg.watt, f.tg.spm, f.tg.power);
    const band = kind === "power" ? bands.power : bands.rate;
    const hasTarget = kind === "rate" || f.tg.power;
    s.latch.update(f.stroke, f.t, () => {
      const v = !f.rowing ? 0 : kind === "power" ? f.power : f.spm;
      const tone: Tone = !f.s.started || !f.rowing || !hasTarget ? "neutral" : inBand(v, band) ? "ok" : "off";
      return { v, tone };
    });
    const { v, tone } = s.latch.value;
    setText(val.current, String(Math.round(v)));
    if (val.current && val.current.dataset.tone !== tone) val.current.dataset.tone = tone;
    setText(target.current, hasTarget ? f.m.view.target(tgt) : "");
    // ease the needle; redraw only while it moves or after a change
    const dt = Math.min(0.1, (f.t - (s.lastT || f.t)) / 1000); s.lastT = f.t;
    const before = s.shown;
    s.shown += (v - s.shown) * Math.min(1, dt * 5);
    const key = `${tgt}|${band?.[0]}|${band?.[1]}|${tone}|${f.scale}`;
    if (!view.dirty && key === s.key && Math.abs(s.shown - before) < 0.01) return;
    s.key = key;
    // number a little above the centre, the target below it inside the open part of the arc
    const { cy } = gaugeGeometry(view.w, view.h), fs = px("gauge", f.scale);
    if (val.current) val.current.style.top = `${cy - fs * 0.15}px`;
    if (target.current) target.current.style.top = `${cy + fs * 0.4}px`;
    view.dirty = false;
    const range = gaugeRange(kind, tgt);
    drawGauge(view, { range, band: hasTarget ? band : null, target: hasTarget ? tgt : null, value: s.shown, tone }, f.scale);
  }), [register, canvas, kind]);

  return (
    <div className={`nv-panel nv-gauge nv-${kind}`}>
      <div className="nv-gauge-dial">
        <canvas ref={ref} />
        <div className="nv-gauge-val" ref={val} data-tone="neutral">0</div>
        <div className="nv-label nv-target" ref={target} />
      </div>
      <div className="nv-cap"><span className="nv-label">{label}</span></div>
    </div>
  );
}
