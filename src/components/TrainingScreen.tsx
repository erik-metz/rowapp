"use client";
/** Workout view. The display is written straight from the game state every frame (like updateHud in the prototype),
 *  so React does not re-render 60 times a second. The logic lives in lib/training/game.ts. */
import { useEffect, useRef, useState } from "react";
import { clamp, fmtPace, fmtTime, now } from "@/lib/format";
import { IDEAL_MEAN } from "@/lib/analysis/curve";
import { coachDistAt, segAt } from "@/lib/training/plan";
import { segLabel } from "@/lib/training/labels";
import { i18n } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { attach, fit, makeView } from "@/lib/ui/canvas";
import { drawScene, type SceneView } from "@/lib/ui/scene";
import { drawCurveInto, targetPeakFor, type ForceView } from "@/lib/ui/forceChart";
import { drawPacer } from "@/lib/ui/pacer";
import { currentDrill, drillRange, strokesLeft } from "@/lib/technique/engine";
import { settings } from "@/lib/training/settings";
import { dev, forces, game, metro, sim, uiHooks } from "@/lib/session";
import { frameHooks, uiPrefs } from "@/lib/uiPrefs";
import { currentHr, hr } from "@/lib/ble/heartRate";
import { hrZone, maxHrFrom } from "@/lib/training/heartRate";
import PlanTimeline from "./PlanTimeline";

export default function TrainingScreen() {
  const g = game.s;
  const plan = g.plan!;
  const { m } = useI18n();
  const T = m.training;
  const root = useRef<HTMLElement>(null);
  const views = useRef({ scene: makeView() as SceneView, force: { ...makeView(), hoverX: null } as ForceView, pacer: makeView() });
  const [tools, setTools] = useState({ showIdeal: true, showZones: true, showPrev: false });
  const toolsRef = useRef(tools);
  const [pacerShow, setPacerShow] = useState(uiPrefs.pacerShow);
  const [simLevel, setSimLevel] = useState(sim.levelPct());

  useEffect(() => {
    const v = views.current;
    const el = <T extends HTMLElement = HTMLDivElement>(id: string) => root.current!.querySelector<T>("#" + id)!;
    const r = {
      phaseName: el("phase-name"), phaseNext: el("phase-next"), target: el("target"), marker: el("timeline-marker"),
      banner: el("banner"), score: el("score"), paused: el("paused"), quality: el("quality"), tip: el("tip"), focus: el("focus"),
      mTime: el("m-time"), mDist: el("m-dist"), mPower: el("m-power"), mPace: el("m-pace"), mSpm: el("m-spm"), mStrokes: el("m-strokes"), mKcal: el("m-kcal"),
      metrics: el("metrics"), mHrBox: el("m-hr-box"), mHr: el("m-hr"),
    };
    attach(v.scene, el<HTMLCanvasElement>("scene")); attach(v.force, el<HTMLCanvasElement>("force")); attach(v.pacer, el<HTMLCanvasElement>("pacer"));

    const drawForce = () => {
      const tp = game.s.active && game.s.plan ? (() => { const tg = game.currentTarget(); return targetPeakFor(tg.watt, tg.spm, game.s.strokeLen, IDEAL_MEAN); })() : null;
      const t = toolsRef.current;
      const m = i18n.get().m;
      drawCurveInto(v.force, forces.list, { ideal: t.showIdeal, zones: t.showZones, prev: t.showPrev, targetPeak: tp }, m);
      const cv = game.s.curve;
      r.quality.innerHTML = `${cv.score ?? "–"}<small>${m.training.technique}</small>`;
      r.tip.innerHTML = cv.tip;
      r.focus.textContent = cv.focus;
    };
    const resize = () => {
      fit(v.scene); fit(v.force);
      if (uiPrefs.pacerShow) fit(v.pacer);
      drawForce();
    };
    uiHooks.redrawForce = drawForce;
    uiHooks.simLevel = () => setSimLevel(sim.levelPct());
    uiPrefs.onPacer = (show) => { setPacerShow(show); requestAnimationFrame(resize); };

    const hud = () => {
      const s = game.s, m = i18n.get().m, T = m.training;
      if (!s.plan) return;
      const pt = game.planTime(), si = segAt(s.plan, pt), seg = s.plan.segs[si], next = s.plan.segs[si + 1];
      r.phaseName.textContent = segLabel(seg, m);
      const segLeft = s.mode === "dist" ? 0 : seg.start + seg.dur - pt;
      const left = s.mode === "dist" ? T.distLeft(Math.max(0, Math.round(seg.d0 + seg.v * seg.dur - coachDistAt(s.plan, pt)))) : T.timeLeft(fmtTime(segLeft));
      r.phaseNext.textContent = `${left}` + (next ? T.next(segLabel(next, m), next.watt) : T.nextFinish);
      // technique drill: name, its one sentence and the strokes left instead of the segment
      const drill = s.tech?.active ?? null, tt = m.technique;
      if (drill) {
        const id = currentDrill(drill)!, n = strokesLeft(drill);
        r.phaseName.textContent = tt.ui.label(tt.names[id]);
        const cues = tt[settings.coachStyle || "friendly"].cues;
        r.phaseNext.textContent = cues[id].cue + (n != null ? ` · ${tt.ui.strokesLeft(n)}` : "");
      }
      const tg = game.currentTarget();
      const { pz, sz } = game.zone();
      let zt = T.zone.ok, zc = "ok";
      const easySeg = ["warm", "cool"].includes(seg.kind);
      if (easySeg) zt = seg.kind === "warm" ? T.zone.warm : T.zone.cool;
      if (!s.started) { zt = T.zone.ready; zc = ""; }
      else if (drill) { zt = tt.ui.zone; zc = "ok"; }
      else if (pz === "low") { zt = T.zone.pLow; zc = "low"; }
      else if (sz === "low") { zt = T.zone.sLow; zc = "low"; }
      else if (sz === "high") { zt = T.zone.sHigh; zc = "high"; }
      else if (pz === "high") { zt = T.zone.pHigh; zc = "high"; }
      r.target.innerHTML = `${easySeg ? T.guide : T.target}: ${easySeg ? T.approx : ""}${tg.watt} W · ${tg.spm}/min <span class="muted" style="font-weight:600">(${fmtPace(tg.watt)} /500 m)</span><span class="zone ${zc}">${zt}</span>`;
      const frac = s.mode === "dist" ? clamp(s.dispDist / s.amount, 0, 1) : clamp(s.elapsed / s.plan.total, 0, 1);
      r.marker.style.left = `calc(${frac * 100}% - 2px)`;

      const active = now() - dev.lastActivity < 6000;
      const p = active ? (s.pSmooth || dev.power) : 0;
      r.mTime.textContent = s.mode === "time" ? fmtTime(Math.max(0, s.plan.total - s.elapsed)) : fmtTime(s.elapsed);
      const fmt = i18n.get().fmt;
      r.mDist.textContent = s.mode === "dist" ? fmt.dist(Math.max(0, s.amount - s.dispDist)) : fmt.dist(s.dispDist);
      r.mPower.textContent = Math.round(p) + " W";
      r.mPace.textContent = fmtPace(p);
      r.mSpm.textContent = String(active ? Math.round(dev.spm) : 0);
      r.mStrokes.textContent = String(s.strokeLog.length);
      r.mKcal.textContent = String(Math.round(s.kcal));
      // heart rate (only shown while a strap or the simulated heart rate is connected)
      const hrOn = hr.connected;
      r.metrics.classList.toggle("with-hr", hrOn);
      r.mHrBox.classList.toggle("hidden", !hrOn);
      if (hrOn) {
        const bpm = currentHr(), max = maxHrFrom(settings), z = bpm != null && max ? hrZone(bpm, max.value) : 0;
        const html = bpm == null ? "–" : `${bpm}` + (z ? `<small class="hr-zone hz${z}" title="${m.heartRate.zones[z - 1]}">${m.heartRate.zone(z)}</small>` : "");
        if (r.mHr.innerHTML !== html) r.mHr.innerHTML = html;
      }
      r.score.innerHTML = `${s.score}<small>${T.points}${s.streak >= 3 ? T.streak(s.streak) : ""}</small>`;
      // banner and pause notice
      const b = r.banner;
      if (b.textContent !== s.banner.text) b.textContent = s.banner.text;
      b.style.opacity = now() < s.banner.until ? "1" : "0";
      const pe = r.paused;
      pe.classList.toggle("hidden", s.started && !s.paused);
      if (s.started && pe.dataset.mode !== "pause") {
        pe.dataset.mode = "pause";
        pe.innerHTML = `${T.paused}<br><small style="font-size:18px">${T.pausedHint}</small>`;
      }
      // update the force-curve display (tip/technique score)
      const cv = s.curve;
      if (r.tip.innerHTML !== cv.tip) { r.tip.innerHTML = cv.tip; r.focus.textContent = cv.focus; r.quality.innerHTML = `${cv.score ?? "–"}<small>${T.technique}</small>`; }
    };
    frameHooks.onFrame = () => {
      hud();
      const m = i18n.get().m;
      drawScene(v.scene, game.s, game.planTime(), m);
      if (uiPrefs.pacerShow) {
        const s = game.s;
        drawPacer(v.pacer, { started: s.started, paused: s.paused, phase: metro.phase(), targetSpm: s.plan ? game.currentTarget().spm : 20, mySpm: dev.spm, range: drillRange(s.tech?.active ?? null) }, m);
      }
    };
    resize();
    const onResize = () => { if (game.s.active) resize(); };
    window.addEventListener("resize", onResize);
    return () => {
      frameHooks.onFrame = () => {};
      uiHooks.redrawForce = () => {};
      uiPrefs.onPacer = () => {};
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const toggle = (key: keyof typeof tools) => {
    const next = { ...tools, [key]: !tools[key] };
    toolsRef.current = next; setTools(next);
    requestAnimationFrame(() => uiHooks.redrawForce());
  };
  const hover = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const cv = e.currentTarget, rect = cv.getBoundingClientRect();
    const x = ("touches" in e ? e.touches[0].clientX : e.clientX) - rect.left;
    views.current.force.hoverX = (x - 46) / (rect.width - 46 - 12); uiHooks.redrawForce();
  };

  return (
    <section id="game" ref={root}>
      <div id="topbar">
        <div>
          <div id="phase-name">{segLabel(plan.segs[0], m)}</div>
          <div id="phase-next" />
        </div>
        <div id="target" />
      </div>
      <div id="timeline-wrap"><PlanTimeline plan={plan} id="timeline" slots={g.tech?.slots} /><div id="timeline-marker" /></div>

      <div id="scene-wrap">
        <canvas id="scene" />
        <div id="banner" style={{ opacity: 0 }} />
        <div id="score">0<small>{T.points}</small></div>
        <div id="paused">{T.waitTitle}<br />{T.waitHint}</div>
        <div id="sim-box" className={dev.source === "sim" ? "" : "hidden"}>
          {T.simulation} <button id="sim-down" onClick={() => sim.down()}>{T.easier}</button> <button id="sim-up" onClick={() => sim.up()}>{T.harder}</button>{" "}
          <span id="sim-level">{T.simLevel(simLevel)}</span>
        </div>
      </div>

      <div id="force-wrap">
        <div id="force-head">
          <h3>{T.forceTitle}</h3>
          <div id="quality">–<small>{T.technique}</small></div>
        </div>
        <canvas id="force" onMouseMove={hover} onTouchMove={hover}
          onMouseLeave={() => { views.current.force.hoverX = null; uiHooks.redrawForce(); }} />
        <div id="force-tools">
          <span className="lg"><i style={{ background: "#ffb020", height: 4 }} />{T.lastStroke}</span>
          <button id="t-ideal" className={tools.showIdeal ? "on" : ""} onClick={() => toggle("showIdeal")}><i className="dash" />{T.targetCurve}</button>
          <button id="t-prev" className={tools.showPrev ? "on" : ""} onClick={() => toggle("showPrev")}><i style={{ background: "#ffffff66" }} />{T.prevStrokes}</button>
          <button id="t-zones" className={tools.showZones ? "on" : ""} onClick={() => toggle("showZones")}>{`${m.chart.regions.legs} · ${m.chart.regions.back} · ${m.chart.regions.arms}`}</button>
        </div>
        <div id="tip">{m.game.tipInitial}</div>
        <div id="focus" />
      </div>

      <div id="pacer-wrap" className={pacerShow ? "" : "hidden"} title={T.pacerTitle}>
        <canvas id="pacer" />
      </div>

      <div id="metrics">
        <div className="m"><label>{T.time}</label><div id="m-time">0:00</div></div>
        <div className="m"><label>{g.mode === "dist" ? T.remaining : T.distance}</label><div id="m-dist">0 m</div></div>
        <div className="m"><label>{T.power}</label><div id="m-power">0 W</div></div>
        <div className="m"><label>{T.pace}</label><div id="m-pace">–</div></div>
        <div className="m"><label>{T.rate}</label><div id="m-spm">0</div></div>
        <div className="m"><label>{T.strokes}</label><div id="m-strokes">0</div></div>
        <div className="m"><label>{T.kcal}</label><div id="m-kcal">0</div></div>
        <div className="m hidden" id="m-hr-box"><label>{m.heartRate.title}</label><div id="m-hr">–</div></div>
      </div>
      <div id="controls">
        <button id="end-btn" onClick={() => { if (confirm(T.endConfirm)) game.finish(true); }}>{T.end}</button>
      </div>
    </section>
  );
}
