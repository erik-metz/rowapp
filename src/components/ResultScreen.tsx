"use client";
/** Result after the workout (showResult in the prototype). The evaluation comes from lib/training/result.ts. */
import { useEffect, useRef, useState } from "react";
import type { RunResult } from "@/lib/training/result";
import { saveSettings, settings } from "@/lib/training/settings";
import { attach, fit, makeView } from "@/lib/ui/canvas";
import { drawCurveInto } from "@/lib/ui/forceChart";
import { useI18n } from "@/lib/i18n/useI18n";
import { ZoneTable } from "./ZoneTable";

export default function ResultScreen({ result, onAgain }: { result: RunResult; onAgain: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [saved, setSaved] = useState(false);
  const tr = result.test;
  const { m } = useI18n();
  const R = m.result;

  useEffect(() => {
    const v = makeView();
    attach(v, canvas.current!); fit(v);
    drawCurveInto(v, result.bestCurve ? [result.bestCurve.raw] : [], { ideal: true, zones: true, prev: false }, m);
  }, [result, m]);

  const applyRef = () => {
    if (!result.refSuggestion) return;
    settings.ref = result.refSuggestion.value; settings.refSet = true; saveSettings(); setSaved(true);
  };

  return (
    <section id="result">
      <h1 id="result-title">{result.title}</h1>
      {result.sim && <p className="muted" id="result-sim">{R.simNote}</p>}
      {tr && (
        <div className="card" id="result-test" style={{ marginBottom: 18 }}>
          <h2>{R.yourResult}</h2>
          <div className="grid">
            <div className="m"><label>{R.map}</label><div>{tr.map} W</div></div>
            <div className="m"><label>{R.ftp}</label><div>{tr.ftp} W</div></div>
            <div className="m"><label>{R.steps}</label><div>{tr.done}</div></div>
            <div className="m"><label>{R.peak}</label><div>{Math.round(tr.peak)} W</div></div>
            <div className="m"><label>{R.maxRate}</label><div>{Math.round(tr.maxSpm)}</div></div>
            <div className="m"><label>{R.sinceLast}</label><div>{tr.delta == null ? R.firstTest : (tr.delta >= 0 ? "+" : "") + tr.delta + " W"}</div></div>
          </div>
          <p dangerouslySetInnerHTML={{ __html: R.explain }} />
          <ZoneTable map={tr.map} />
          <p className="muted" style={{ fontSize: 14 }}>{R.note}</p>
        </div>
      )}
      <div className="grid" id="result-grid">
        {result.cards.map(([l, v]) => <div className="m" key={l}><label>{l}</label><div>{v}</div></div>)}
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <h2>{R.bestStroke}</h2>
        <canvas id="result-force" ref={canvas} />
        <p id="result-tip" dangerouslySetInnerHTML={{ __html: result.tip }} />
      </div>
      <div className="card">
        <h2>{R.segments}</h2>
        <table id="result-table">
          <tbody>
            <tr><th>{R.segment}</th><th>{R.target}</th><th>{R.actual}</th><th>{R.inZone}</th></tr>
            {result.rows.map((r, i) => <tr key={i}><td>{r.label}</td><td>{r.target}</td><td>{r.actual}</td><td>{r.inZone}</td></tr>)}
          </tbody>
        </table>
      </div>
      {result.drills.length > 0 && (
        <div className="card" id="result-drills">
          <h2>{m.technique.ui.resultTitle}</h2>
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
      <div className="row" style={{ justifyContent: "flex-end" }}>
        {result.refSuggestion && (
          <button id="ref-update" disabled={saved} onClick={applyRef}>{saved ? result.refSuggestion.saved : result.refSuggestion.label}</button>
        )}
        <button id="again-btn" className="primary" onClick={onAgain}>{R.back}</button>
      </div>
    </section>
  );
}
