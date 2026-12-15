"use client";
/** Result after the workout. Order: what you did (four key numbers and the comparison with your best), what to do
 *  next (suggested steady power), how well you followed the plan (one bar per segment), heart rate (time in zones),
 *  technique (best stroke, drills) and the remaining numbers. The evaluation comes from lib/training/result.ts. */
import { useEffect, useRef, useState } from "react";
import { fmtTime } from "@/lib/format";
import type { RunResult, SegmentRow } from "@/lib/training/result";
import { saveSettings, settings } from "@/lib/training/settings";
import { attach, fit, makeView } from "@/lib/ui/canvas";
import { drawCurveInto } from "@/lib/ui/forceChart";
import { HR_ZONE_COLORS } from "@/lib/ui/viewStyle";
import { useI18n } from "@/lib/i18n/useI18n";
import { ZoneTable } from "./ZoneTable";

/** "On target" from this share counts as good (green), below as orange. */
const GOOD_IN_ZONE = 70;

export default function ResultScreen({ result, onAgain }: { result: RunResult; onAgain: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [saved, setSaved] = useState(false);
  const tr = result.test;
  const { m, fmt } = useI18n();
  const R = m.result, C = R.cards;

  useEffect(() => {
    if (!canvas.current) return;
    const v = makeView();
    attach(v, canvas.current); fit(v);
    drawCurveInto(v, result.bestCurve ? [result.bestCurve.raw] : [], { ideal: true, zones: true, prev: false }, m);
  }, [result, m]);

  const applyRef = () => {
    if (!result.refSuggestion) return;
    settings.ref = result.refSuggestion.value; settings.refSet = true; saveSettings(); setSaved(true);
  };

  const h = result.hero;
  const key: [string, string, string?][] = [
    [fmtTime(h.secs), C.time],
    [fmt.dist(h.dist), C.distance],
    [`${Math.round(h.avgP)} W`, C.avgPower],
    [`${Math.round(h.inZone)} %`, C.inZone, h.inZone >= GOOD_IN_ZONE ? "ok" : "off"],
  ];
  const shown = new Set([C.time, C.distance, C.avgPower, C.inZone, m.heartRate.avg, m.heartRate.max]);
  const more = result.cards.filter(([l]) => !shown.has(l));
  const cmp = result.compare;
  const cmpText = !cmp ? null : cmp.delta === 0 ? R.compare.same
    : cmp.kind === "time" ? (cmp.delta > 0 ? R.compare.faster : R.compare.slower)(fmtTime(Math.abs(cmp.delta)))
      : (cmp.delta > 0 ? R.compare.further : R.compare.shorter)(fmt.dist(Math.abs(cmp.delta)));

  return (
    <section id="result">
      <header className="card rs-hero">
        <div className="rs-head">
          <h1 id="result-title">{result.title}</h1>
          <span className="rs-plan">{result.label}</span>
        </div>
        {result.sim && <p className="muted" id="result-sim">{R.simNote}</p>}
        <div className="rs-key">
          {key.map(([v, l, tone]) => (
            <div key={l}><div className="rs-v" data-tone={tone}>{v}</div><div className="rs-l">{l}</div></div>
          ))}
        </div>
        {cmpText && <p className="rs-compare" data-tone={cmp!.delta >= 0 ? "ok" : "off"}>{cmpText}</p>}
      </header>

      {result.refSuggestion && (
        <div className="card rs-suggest">
          <h2>{R.suggestion}</h2>
          <button id="ref-update" className={saved ? "" : "primary"} disabled={saved} onClick={applyRef}>
            {saved ? result.refSuggestion.saved : result.refSuggestion.label}
          </button>
        </div>
      )}

      {tr && (
        <div className="card" id="result-test">
          <h2>{R.yourResult}</h2>
          <div className="rs-test-main">
            <div><div className="rs-v">{tr.map} W</div><div className="rs-l">{R.map}</div></div>
            <div><div className="rs-v">{tr.ftp} W</div><div className="rs-l">{R.ftp}</div></div>
            <div><div className="rs-v" data-tone={tr.delta == null ? undefined : tr.delta >= 0 ? "ok" : "off"}>
              {tr.delta == null ? R.firstTest : (tr.delta >= 0 ? "+" : "") + tr.delta + " W"}</div><div className="rs-l">{R.sinceLast}</div></div>
          </div>
          <div className="rs-small">
            <span>{R.steps}: <b>{tr.done}</b></span>
            <span>{R.peak}: <b>{Math.round(tr.peak)} W</b></span>
            <span>{R.maxRate}: <b>{Math.round(tr.maxSpm)}</b></span>
            {tr.maxHr ? <span>{m.heartRate.max}: <b>{tr.maxHr} {m.heartRate.bpm}</b></span> : null}
          </div>
          <p dangerouslySetInnerHTML={{ __html: R.explain }} />
          <ZoneTable map={tr.map} />
          <p className="muted" style={{ fontSize: 14 }}>{R.note}</p>
        </div>
      )}

      {result.rows.length > 0 && (
        <div className="card">
          <h2>{R.segments}</h2>
          <SegmentBars rows={result.rows} target={R.target} inZone={R.inZone} />
        </div>
      )}

      {result.hr && (
        <div className="card">
          <h2>{m.heartRate.title}</h2>
          <div className="rs-small">
            <span>{m.heartRate.avg}: <b>{result.hr.avg} {m.heartRate.bpm}</b></span>
            <span>{m.heartRate.max}: <b>{result.hr.max} {m.heartRate.bpm}</b></span>
          </div>
          {result.hr.zones ? (
            <>
              <div className="rs-l" style={{ margin: "14px 0 6px" }}>{R.hrZones}</div>
              <div className="rs-hrbar">
                {result.hr.zones.map((f, i) => f > 0 && <i key={i} style={{ flexGrow: f, background: HR_ZONE_COLORS[i] }} />)}
              </div>
              <div className="rs-legend">
                {result.hr.zones.map((f, i) => (
                  <span key={i}><i style={{ background: HR_ZONE_COLORS[i] }} />{m.heartRate.zone(i + 1)} {m.heartRate.zones[i]} <b>{Math.round(f * 100)} %</b></span>
                ))}
              </div>
            </>
          ) : <p className="muted">{m.heartRate.noMax}</p>}
        </div>
      )}

      <div className="card">
        <h2>{R.bestStroke}</h2>
        <canvas id="result-force" ref={canvas} />
        <p id="result-tip" dangerouslySetInnerHTML={{ __html: result.tip }} />
        {result.drills.length > 0 && (
          <div id="result-drills">
            <h2 style={{ marginTop: 18 }}>{m.technique.ui.resultTitle}</h2>
            <table>
              <tbody>
                <tr><th>{m.technique.ui.cols.drill}</th><th>{m.technique.ui.cols.result}</th><th>{m.technique.ui.cols.measured}</th><th>{m.technique.ui.cols.points}</th></tr>
                {result.drills.map((d, i) => (
                  <tr key={i}>
                    <td>{d.name}</td>
                    <td className={d.ok == null ? "" : d.ok ? "drill-ok" : "drill-retry"}>{d.result}</td>
                    <td>{d.measured}</td><td>+{d.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {more.length > 0 && (
        <div className="card">
          <h2>{R.more}</h2>
          <div className="rs-more" id="result-grid">
            {more.map(([l, v]) => <div key={l}><div className="rs-mv">{v}</div><div className="rs-l">{l}</div></div>)}
          </div>
        </div>
      )}

      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button id="again-btn" className="primary" onClick={onAgain}>{R.back}</button>
      </div>
    </section>
  );
}

/** One bar per segment: your average power (green when mostly on target, orange otherwise), a line at the target,
 *  and the share of strokes on target. */
function SegmentBars({ rows, target, inZone }: { rows: SegmentRow[]; target: string; inZone: string }) {
  const top = Math.max(1, ...rows.map((r) => Math.max(r.targetW, r.actualW))) * 1.1;
  return (
    <div className="rs-segs">
      {rows.map((r, i) => {
        const tone = r.inZonePct >= GOOD_IN_ZONE ? "ok" : "off";
        return (
          <div className="rs-seg" key={i} title={`${target}: ${r.target} · ${r.actual}`}>
            <div className="rs-seg-name">{r.label}</div>
            <div className="rs-seg-track">
              <i className="rs-seg-fill" data-tone={tone} style={{ width: `${(100 * r.actualW) / top}%` }} />
              <i className="rs-seg-target" style={{ left: `${(100 * r.targetW) / top}%` }} />
            </div>
            <div className="rs-seg-val"><b>{r.actualW} W</b> <span className="muted">/ {r.targetW} W</span></div>
            <div className="rs-seg-zone" data-tone={tone}>{r.inZonePct} % <span className="muted">{inZone}</span></div>
          </div>
        );
      })}
    </div>
  );
}
