"use client";
/** Technique drill card (Plan 5 + Plan 10). A minute before a drill: what comes, how it is done and what it is for,
 *  with the time until it starts, so the spoken explanation can be read along. While the drill runs: its name, its
 *  one sentence, its goal and the strokes left. Changes once per stroke or second at most. */
import { useEffect, useRef } from "react";
import { fmtTime } from "@/lib/format";
import { currentDrill, previewLeft, strokesLeft } from "@/lib/technique/engine";
import { settings } from "@/lib/training/settings";
import { setText, type Register } from "./frame";

export default function DrillCard({ register, onShow }: { register: Register; onShow: (on: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const goal = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);

  useEffect(() => register((f) => {
    const a = f.drill, pre = a ? null : previewLeft(f.s.tech, f.pt), on = !!a || !!pre;
    if (box.current && box.current.classList.contains("hidden") === on) { box.current.classList.toggle("hidden", !on); onShow(on); }
    if (!on) return;
    const tt = f.m.technique, G = tt.ui.guideLabels;
    if (pre) {
      setText(label.current, tt.ui.upcoming(fmtTime(Math.ceil(pre.left))));
      setText(name.current, tt.names[pre.drill]);
      setText(cue.current, `${G.how}: ${tt.guide[pre.drill].how}`);
      setText(goal.current, `${G.goal}: ${tt.guide[pre.drill].goal}`);
      setText(left.current, "");
      return;
    }
    const id = currentDrill(a)!, n = strokesLeft(a);
    setText(label.current, tt.ui.legend);
    setText(name.current, tt.names[id]);
    setText(cue.current, tt[settings.coachStyle || "friendly"].cues[id].cue);
    setText(goal.current, `${G.goal}: ${tt.guide[a!.id].goal}`);
    setText(left.current, n != null ? tt.ui.strokesLeft(n) : "");
  }), [register, onShow]);

  return (
    <div className="nv-panel nv-drill hidden" ref={box}>
      <div className="nv-drill-main">
        <div className="nv-label" ref={label} />
        <div className="nv-drill-name" ref={name} />
        <div className="nv-drill-cue" ref={cue} />
        <div className="nv-drill-goal" ref={goal} />
      </div>
      <div className="nv-drill-left" ref={left} />
    </div>
  );
}
