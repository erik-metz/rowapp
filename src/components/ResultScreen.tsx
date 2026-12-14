"use client";
/** Ergebnis nach dem Training (showResult im Prototyp). Die Auswertung kommt aus lib/training/result.ts. */
import { useEffect, useRef, useState } from "react";
import type { RunResult } from "@/lib/training/result";
import { saveSettings, settings } from "@/lib/training/settings";
import { attach, fit, makeView } from "@/lib/ui/canvas";
import { drawCurveInto } from "@/lib/ui/forceChart";
import { ZoneTable } from "./ZoneTable";

export default function ResultScreen({ result, onAgain }: { result: RunResult; onAgain: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [saved, setSaved] = useState(false);
  const tr = result.test;

  useEffect(() => {
    const v = makeView();
    attach(v, canvas.current!); fit(v);
    drawCurveInto(v, result.bestCurve ? [result.bestCurve.raw] : [], { ideal: true, zones: true, prev: false });
  }, [result]);

  const applyRef = () => {
    if (!result.refSuggestion) return;
    settings.ref = result.refSuggestion.value; settings.refSet = true; saveSettings(); setSaved(true);
  };

  return (
    <section id="result">
      <h1 id="result-title">{result.title}</h1>
      {tr && (
        <div className="card" id="result-test" style={{ marginBottom: 18 }}>
          <h2>Dein Ergebnis</h2>
          <div className="grid">
            <div className="m"><label>Maximalleistung (MAP)</label><div>{tr.map} W</div></div>
            <div className="m"><label>Schwelle (geschätzt)</label><div>{tr.ftp} W</div></div>
            <div className="m"><label>Stufen geschafft</label><div>{tr.done}</div></div>
            <div className="m"><label>Spitze (1 Zug)</label><div>{Math.round(tr.peak)} W</div></div>
            <div className="m"><label>Max. Zugrate</label><div>{Math.round(tr.maxSpm)}</div></div>
            <div className="m"><label>Seit letztem Test</label><div>{tr.delta == null ? "erster Test" : (tr.delta >= 0 ? "+" : "") + tr.delta + " W"}</div></div>
          </div>
          <p>
            <b>Maximalleistung</b> = die höchste Stufe, die du gehalten hast (anteilig für die angefangene Minute). Die <b>Schwelle</b> (≈ 75 %) ist die Leistung,
            die du etwa eine Stunde lang durchhalten könntest. Daraus ergeben sich deine Trainingsbereiche:
          </p>
          <ZoneTable map={tr.map} />
          <p className="muted" style={{ fontSize: 14 }}>
            Wie fit du bist, misst du am besten an dir selbst: Wiederhole den Test alle 4–6 Wochen unter gleichen Bedingungen. Die Watt-Werte des WP1000 sind aus der
            Kalibrierung geschätzt und nicht direkt mit Concept2 oder anderen Geräten vergleichbar – Veränderungen von Test zu Test sind aber aussagekräftig.
          </p>
        </div>
      )}
      <div className="grid" id="result-grid">
        {result.cards.map(([l, v]) => <div className="m" key={l}><label>{l}</label><div>{v}</div></div>)}
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <h2>Dein bester Zug (Technik)</h2>
        <canvas id="result-force" ref={canvas} />
        <p id="result-tip" dangerouslySetInnerHTML={{ __html: result.tip }} />
      </div>
      <div className="card">
        <h2>Abschnitte</h2>
        <table id="result-table">
          <tbody>
            <tr><th>Abschnitt</th><th>Ziel</th><th>Ist (Ø)</th><th>im Ziel</th></tr>
            {result.rows.map((r, i) => <tr key={i}><td>{r.label}</td><td>{r.target}</td><td>{r.actual}</td><td>{r.inZone}</td></tr>)}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        {result.refSuggestion && (
          <button id="ref-update" disabled={saved} onClick={applyRef}>{saved ? result.refSuggestion.saved : result.refSuggestion.label}</button>
        )}
        <button id="again-btn" className="primary" onClick={onAgain}>Zurück zur Auswahl</button>
      </div>
    </section>
  );
}
