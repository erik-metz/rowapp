"use client";
/** Heart rate as a ring with the zone (Plan 5). Shown only while a strap or the simulated heart rate is connected;
 *  the value changes once per stroke. */
import { useEffect, useRef } from "react";
import { currentHr, hr } from "@/lib/ble/heartRate";
import { hrZone, maxHrFrom } from "@/lib/training/heartRate";
import { settings } from "@/lib/training/settings";
import { drawHeartRing } from "@/lib/ui/heartRing";
import { StrokeLatch } from "@/lib/ui/viewModel";
import { HR_ZONE_COLORS } from "@/lib/ui/viewStyle";
import { useI18n } from "@/lib/i18n/useI18n";
import { setText, useCanvas, type Register } from "./frame";

export default function HeartRing({ register, onShow }: { register: Register; onShow: (on: boolean) => void }) {
  const { m } = useI18n();
  const { ref, view: canvas } = useCanvas();
  const box = useRef<HTMLDivElement>(null);
  const bpmEl = useRef<HTMLDivElement>(null);
  const zoneEl = useRef<HTMLDivElement>(null);
  const st = useRef({ latch: new StrokeLatch<number | null>(null), drawn: "" });

  useEffect(() => register((f) => {
    const view = canvas.current;
    const on = hr.connected;
    if (box.current && box.current.classList.contains("hidden") === on) { box.current.classList.toggle("hidden", !on); onShow(on); }
    if (!on) return;
    const s = st.current;
    s.latch.update(f.stroke, f.t, () => currentHr());
    const mh = maxHrFrom(settings), bpm = s.latch.value, max = mh?.value ?? null, rest = mh?.rest ?? null;
    const z = bpm != null && max ? hrZone(bpm, max, rest) : 0;
    setText(bpmEl.current, bpm == null ? "–" : String(bpm));
    setText(zoneEl.current, z ? `${f.m.heartRate.zone(z)} · ${f.m.heartRate.zones[z - 1]}` : f.m.heartRate.bpm);
    // the zone name in its colour (as the ring section)
    const el = zoneEl.current;
    if (el && el.dataset.zone !== String(z)) { el.dataset.zone = String(z); el.style.color = z ? HR_ZONE_COLORS[z - 1] : ""; }
    const key = `${bpm}|${max}|${rest}`;
    if (!view.dirty && key === s.drawn) return;
    s.drawn = key; view.dirty = false;
    drawHeartRing(view, bpm, max, rest);
  }), [register, canvas, onShow]);

  return (
    <div className="nv-panel nv-hr hidden" ref={box}>
      <div className="nv-hr-ring">
        <canvas ref={ref} />
        <div className="nv-hr-val">
          <div className="nv-tile-num" ref={bpmEl}>–</div>
        </div>
      </div>
      <div className="nv-label nv-hr-zone" ref={zoneEl}>{m.heartRate.title}</div>
    </div>
  );
}
