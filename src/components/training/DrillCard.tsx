"use client";
/** Technique drill card (Plan 5 + Plan 10): drill name, its one sentence and the strokes left. Shown only while a
 *  drill runs; changes once per stroke at most. Reads the drill engine like the classic view does. */
import { useEffect, useRef } from "react";
import { currentDrill, strokesLeft } from "@/lib/technique/engine";
import { settings } from "@/lib/training/settings";
import { setText, type Register } from "./frame";

export default function DrillCard({ register, onShow }: { register: Register; onShow: (on: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);

  useEffect(() => register((f) => {
    const a = f.drill, on = !!a;
    if (box.current && box.current.classList.contains("hidden") === on) { box.current.classList.toggle("hidden", !on); onShow(on); }
    if (!a) return;
    const tt = f.m.technique, id = currentDrill(a)!, n = strokesLeft(a);
    setText(label.current, tt.ui.legend);
    setText(name.current, tt.names[id]);
    setText(cue.current, tt[settings.coachStyle || "friendly"].cues[id].cue);
    setText(left.current, n != null ? tt.ui.strokesLeft(n) : "");
  }), [register, onShow]);

  return (
    <div className="nv-panel nv-drill hidden" ref={box}>
      <div className="nv-drill-main">
        <div className="nv-label" ref={label} />
        <div className="nv-drill-name" ref={name} />
        <div className="nv-drill-cue" ref={cue} />
      </div>
      <div className="nv-drill-left" ref={left} />
    </div>
  );
}
