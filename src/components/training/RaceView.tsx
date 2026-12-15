"use client";
/** Race in side view with large boats (Plan 5). The gap to the coach boat is the large number top left
 *  ("+12 m" green / "−8 m" orange) and changes once per stroke. Banner, score and the pause overlay sit on top. */
import { useRef, useState, useEffect } from "react";
import { now } from "@/lib/format";
import { ghostDistAt } from "@/lib/training/history";
import { drawRace, type RaceBoat, type RaceCamera } from "@/lib/ui/race";
import { gapInfo, StrokeLatch } from "@/lib/ui/viewModel";
import { useI18n } from "@/lib/i18n/useI18n";
import { dev, sim, uiHooks } from "@/lib/session";
import { setText, useCanvas, type Register } from "./frame";

export default function RaceView({ register }: { register: Register }) {
  const { m } = useI18n();
  const T = m.training;
  const { ref, view: canvas } = useCanvas<RaceCamera>();
  const gap = useRef<HTMLDivElement>(null);
  const score = useRef<HTMLDivElement>(null);
  const banner = useRef<HTMLDivElement>(null);
  const paused = useRef<HTMLDivElement>(null);
  const pausedTitle = useRef<HTMLDivElement>(null);
  const pausedHint = useRef<HTMLDivElement>(null);
  const latch = useRef(new StrokeLatch({ gap: 0, score: 0 }));
  const [simLevel, setSimLevel] = useState(sim.levelPct());

  useEffect(() => {
    uiHooks.simLevel = () => setSimLevel(sim.levelPct());
    return () => { uiHooks.simLevel = () => {}; };
  }, []);

  useEffect(() => register((f) => {
    const view = canvas.current;
    const s = f.s, m = f.m;
    const seg = f.info.seg;
    const boats: RaceBoat[] = [];
    if (s.bestGhost) boats.push({ d: ghostDistAt(s.bestGhost, s.elapsed), phi: (s.elapsed * seg.spm / 60) % 1, name: m.scene.best, kind: "ghost" });
    boats.push({ d: s.opponent.d, phi: (s.elapsed * seg.spm / 60 + 0.3) % 1, name: m.scene.coach, kind: "coach" });
    boats.push({ d: s.dispDist, phi: s.phi, name: m.scene.you, kind: "you" });
    drawRace(view, { boats, me: s.dispDist, finish: s.mode === "dist" ? s.amount : null, reset: s.elapsed < 0.5 || view.dirty && view.span == null, t: f.t }, f.scale);
    view.dirty = false;
    // gap and score: once per stroke
    latch.current.update(f.stroke, f.t, () => ({ gap: s.dispDist - s.opponent.d, score: s.score }));
    const g = gapInfo(latch.current.value.gap);
    setText(gap.current, g.text);
    if (gap.current && gap.current.dataset.tone !== g.tone) gap.current.dataset.tone = g.tone;
    setText(score.current, String(latch.current.value.score));
    // banner
    const b = banner.current;
    if (b) {
      setText(b, s.banner.text);
      const vis = now() < s.banner.until && !!s.banner.text ? "1" : "0";
      if (b.style.opacity !== vis) b.style.opacity = vis;
    }
    // waiting for the first stroke / paused
    const p = paused.current;
    if (p) {
      const show = !s.started || s.paused;
      p.classList.toggle("hidden", !show);
      setText(pausedTitle.current, s.started ? m.training.paused : m.training.waitTitle);
      setText(pausedHint.current, s.started ? m.training.pausedHint : m.training.waitHint);
    }
  }), [register, canvas]);

  return (
    <div className="nv-panel nv-race">
      <canvas ref={ref} />
      <div className="nv-gap-box">
        <div className="nv-gap" ref={gap} data-tone="ok">0 m</div>
        <div className="nv-label">{m.view.gap}</div>
      </div>
      <div className="nv-score">
        <div ref={score}>0</div>
        <div className="nv-label">{T.points}</div>
      </div>
      <div className="nv-banner" ref={banner} style={{ opacity: 0 }} />
      <div className="nv-paused" ref={paused}>
        <div ref={pausedTitle}>{T.waitTitle}</div>
        <div className="nv-paused-hint" ref={pausedHint}>{T.waitHint}</div>
      </div>
      {dev.source === "sim" && (
        // compact and top centre, so it never covers the distance marks along the bottom
        <div className="nv-sim" role="group" aria-label={`${T.simulation} ${T.simLevel(simLevel)}`} title={`${T.simulation} ${T.simLevel(simLevel)}`}>
          <button onClick={() => sim.down()} aria-label={T.easier} title={T.easier}>−</button>
          <span>{simLevel} %</span>
          <button onClick={() => sim.up()} aria-label={T.harder} title={T.harder}>+</button>
        </div>
      )}
    </div>
  );
}
