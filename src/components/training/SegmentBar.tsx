"use client";
/** Segment bar (Plan 5): segment name, progress through it and one countdown to what comes next ("Sprint in 0:48");
 *  in the step test also the goal step (so the test is not open-ended) and the result during the cool-down.
 *  Clock texts tick once per second; the bar fills smoothly. */
import { useEffect, useRef, useState } from "react";
import { fmtTime } from "@/lib/format";
import { segLabel } from "@/lib/training/labels";
import { game } from "@/lib/session";
import { secondsFor, testGoalText, timelineView } from "@/lib/ui/viewModel";
import PlanTimeline from "../PlanTimeline";
import { setText, type Register } from "./frame";

export default function SegmentBar({ register }: { register: Register }) {
  const name = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null);
  const next = useRef<HTMLDivElement>(null);
  const goal = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  // the timeline re-renders only when its segments change (step test horizon, cool-down added)
  const [tl, setTl] = useState(() => timelineView(game.s.plan!, game.s.test, 0));

  useEffect(() => register((f) => {
    const { info, m, fmt } = f;
    setText(name.current, segLabel(info.seg, m));
    if (fill.current) fill.current.style.width = `${(info.frac * 100).toFixed(1)}%`;
    // next segment (or the finish); in distance mode as time at the current speed for sprints, else in metres
    const when = info.unit === "s" ? fmtTime(info.nextIn)
      : info.next?.kind === "sprint" ? fmtTime(secondsFor(info.nextIn, f.s.pSmooth || info.seg.watt)) : fmt.dist(info.nextIn);
    setText(next.current, info.next ? m.view.nextIn(segLabel(info.next, m), when) : m.view.finishIn(when));
    const g = testGoalText(f.s.test, info.seg, m.view);
    setText(goal.current, g);
    if (goal.current) goal.current.hidden = !g;
    const v = timelineView(f.s.plan!, f.s.test, f.pt);
    if (v.segs.length !== tl.segs.length || v.total !== tl.total) setTl(v);
    if (marker.current) marker.current.style.left = `${(v.frac * 100).toFixed(2)}%`;
  }), [register, tl]);

  return (
    <div className="nv-panel nv-seg">
      <div className="nv-seg-name" ref={name} />
      <div className="nv-seg-bar"><i ref={fill} /></div>
      <div className="nv-seg-next" ref={next} />
      <div className="nv-seg-goal" ref={goal} hidden />
      <div className="nv-timeline">
        <PlanTimeline plan={{ segs: tl.segs, total: tl.total }} slots={game.s.tech?.slots} className="nv-timeline-bar" />
        <div className="nv-timeline-marker" ref={marker} />
      </div>
    </div>
  );
}
