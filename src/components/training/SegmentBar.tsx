"use client";
/** Segment bar (Plan 5): segment name, progress through it, time (or metres) left and "Sprint in 0:48";
 *  in the step test also the goal step (so the test is not open-ended) and the result during the cool-down.
 *  Clock texts tick once per second; the bar fills smoothly. */
import { useEffect, useRef } from "react";
import { fmtTime } from "@/lib/format";
import { segLabel } from "@/lib/training/labels";
import { secondsFor, testGoalText } from "@/lib/ui/viewModel";
import { setText, type Register } from "./frame";

export default function SegmentBar({ register }: { register: Register }) {
  const name = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLDivElement>(null);
  const goal = useRef<HTMLDivElement>(null);

  useEffect(() => register((f) => {
    const { info, m, fmt } = f, T = m.training;
    setText(name.current, segLabel(info.seg, m));
    if (fill.current) fill.current.style.width = `${(info.frac * 100).toFixed(1)}%`;
    const leftText = info.unit === "m" ? T.distLeft(info.left) : T.timeLeft(fmtTime(info.left));
    setText(left.current, leftText);
    // next segment (or the finish); in distance mode as time at the current speed for sprints, else in metres
    const when = info.unit === "s" ? fmtTime(info.nextIn)
      : info.next?.kind === "sprint" ? fmtTime(secondsFor(info.nextIn, f.s.pSmooth || info.seg.watt)) : fmt.dist(info.nextIn);
    setText(next.current, info.next ? m.view.nextIn(segLabel(info.next, m), when) : m.view.finishIn(when));
    const g = testGoalText(f.s.test, info.seg, m.view);
    setText(goal.current, g);
    if (goal.current) goal.current.hidden = !g;
  }), [register]);

  return (
    <div className="nv-panel nv-seg">
      <div className="nv-seg-name" ref={name} />
      <div className="nv-seg-bar"><i ref={fill} /></div>
      <div className="nv-seg-left" ref={left} />
      <div className="nv-seg-next" ref={next} />
      <div className="nv-seg-goal" ref={goal} hidden />
    </div>
  );
}
