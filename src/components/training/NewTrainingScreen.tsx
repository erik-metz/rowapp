"use client";
/** New training view (Plan 5, "readable from 3 m away"), the default; "Classic" is selectable on the start page.
 *  Layout 16:9: segment bar | (drill card) | race + force | watts, stroke rate, pacer, heart rate, time/distance.
 *  During warm-up, cool-down and drills (`focusView`) the figure zooms in over race, force and the bottom row.
 *  Every component renders once and registers a painter; the frame loop (frameHooks.onFrame) calls them, so React
 *  never re-renders at 60 fps. Sizes come from lib/ui/viewStyle.ts (checked by tests/trainingView.test.ts). */
import { useCallback, useEffect, useRef, useState } from "react";
import { fmtTime, now } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { dev, game } from "@/lib/session";
import { frameHooks } from "@/lib/uiPrefs";
import { drillTargets } from "@/lib/technique/engine";
import { saveSettings, settings } from "@/lib/training/settings";
import { focusView, segmentInfo, StrokeLatch } from "@/lib/ui/viewModel";
import { cssVars, viewScale, VIEW_DISTANCES, type ViewDistance } from "@/lib/ui/viewStyle";
import { setText, type Frame, type Painter, type Register } from "./frame";
import DrillCard from "./DrillCard";
import FocusStage from "./FocusStage";
import ForceLive from "./ForceLive";
import Gauge from "./Gauge";
import HeartRing from "./HeartRing";
import PacerFigure from "./PacerFigure";
import RaceView from "./RaceView";
import SegmentBar from "./SegmentBar";

export default function NewTrainingScreen() {
  const { m } = useI18n();
  const T = m.training;
  const root = useRef<HTMLElement>(null);
  const painters = useRef(new Set<Painter>());
  const scale = useRef(1);
  const [distance, setDistance] = useState<ViewDistance>(settings.viewDistance ?? "normal");

  const register = useCallback<Register>((p) => {
    painters.current.add(p);
    return () => { painters.current.delete(p); };
  }, []);
  const flag = useCallback((cls: string) => (on: boolean) => root.current?.classList.toggle(cls, on), []);

  // font scale from the viewport and the distance mode, written as CSS custom properties
  useEffect(() => {
    const apply = () => {
      scale.current = viewScale(window.innerWidth, window.innerHeight, distance);
      const el = root.current;
      if (el) for (const [k, v] of Object.entries(cssVars(scale.current))) el.style.setProperty(k, v);
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [distance]);

  useEffect(() => {
    frameHooks.onFrame = () => {
      const s = game.s;
      if (!s.plan) return;
      const { m, fmt } = i18n.get();
      const pt = game.planTime();
      const info = segmentInfo(s.plan, pt, s.mode === "dist" && !s.mainDone ? game.metresLeft() : null);
      const drill = s.tech?.active ?? null;
      const tg = drillTargets(info.seg, drill);
      const rowing = now() - dev.lastActivity < 6000;
      const f: Frame = {
        s, m, fmt, t: now(), scale: scale.current, pt, info, tg, drill, rowing,
        power: rowing ? s.pSmooth || dev.power : 0, spm: rowing ? dev.spm : 0, stroke: s.strokeLog.length,
      };
      const focus = focusView(info.seg.kind, !!drill);
      if (root.current && root.current.classList.contains("focus") !== focus) root.current.classList.toggle("focus", focus);
      painters.current.forEach((p) => p(f));
    };
    return () => { frameHooks.onFrame = () => {}; };
  }, []);

  const nextDistance = () => {
    const d = VIEW_DISTANCES[(VIEW_DISTANCES.indexOf(distance) + 1) % VIEW_DISTANCES.length];
    settings.viewDistance = d; saveSettings(); setDistance(d);
  };

  return (
    <section id="game-new" ref={root} data-distance={distance}>
      <SegmentBar register={register} />
      <DrillCard register={register} onShow={flag("with-drill")} />
      <RaceView register={register} />
      <ForceLive register={register} />
      <div className="nv-bottom">
        <Gauge kind="power" label={m.view.watts} register={register} />
        <Gauge kind="rate" label={m.view.rate} register={register} />
        <PacerFigure register={register} />
        <HeartRing register={register} onShow={flag("with-hr")} />
        <TimeTiles register={register} />
      </div>
      <FocusStage register={register} />
      <div className="nv-controls">
        <button onClick={nextDistance}>{m.view.distance}: {m.view.distances[distance]}</button>
        <button onClick={() => { if (confirm(T.endConfirm)) game.finish(true); }}>{T.end}</button>
      </div>
    </section>
  );
}

/** Time (clock, once per second) and distance (once per stroke). */
function TimeTiles({ register }: { register: Register }) {
  const { m } = useI18n();
  const T = m.training;
  const g = game.s;
  const time = useRef<HTMLDivElement>(null);
  const dist = useRef<HTMLSpanElement>(null);
  const unit = useRef<HTMLSpanElement>(null);
  const latch = useRef(new StrokeLatch(0));
  useEffect(() => register((f) => {
    const s = f.s;
    setText(time.current, fmtTime(s.mode === "time" ? Math.max(0, s.plan!.total - s.elapsed) : s.elapsed));
    latch.current.update(f.stroke, f.t, () => (s.mode === "dist" ? game.metresLeft() : s.dispDist));
    const d = latch.current.value;
    // number large, unit small behind it (never on a line of its own)
    const text = f.fmt.dist(d), sp = text.lastIndexOf(" ");
    setText(dist.current, sp > 0 ? text.slice(0, sp) : text);
    setText(unit.current, sp > 0 ? text.slice(sp + 1) : "");
  }), [register]);
  return (
    <div className="nv-panel nv-tiles">
      <div><div className="nv-tile-num" ref={time}>0:00</div><div className="nv-label">{g.mode === "time" ? T.remaining : T.time}</div></div>
      <div><div className="nv-tile-num"><span ref={dist}>0</span><span className="nv-unit" ref={unit}>m</span></div><div className="nv-label">{g.mode === "dist" ? T.remaining : T.distance}</div></div>
    </div>
  );
}
