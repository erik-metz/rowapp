/** Auswertung am Trainingsende und Speichern in der lokalen Historie. Verhalten unverändert aus prototype/app.js (showResult). */
import { fmtDist, fmtTime } from '../format';
import type { CurveAnalysis } from '../analysis/curve';
import { topIssue } from '../analysis/curve';
import { ISSUES } from '../coach/phrases';
import type { GameState } from './game';
import type { TestResult } from './fitnessTest';
import { saveRun, saveTest, tests } from './history';
import { planLabel } from './plan';

export interface SegmentRow { label: string; target: string; actual: string; inZone: string }
export interface RunResult {
  aborted: boolean;
  title: string;
  test: (TestResult & { delta: number | null }) | null;
  cards: [string, string | number][];
  rows: SegmentRow[];
  bestCurve: CurveAnalysis | null;
  /** HTML wie im Prototyp (mit <b>) */
  tip: string;
  /** Vorschlag für die Dauerleistung (Knopf) oder null */
  refSuggestion: { value: number; label: string; saved: string } | null;
}

export function summarize(g: GameState, analyses: (CurveAnalysis | null)[], aborted: boolean, currentRef: number): RunResult {
  const strokes = g.strokeLog;
  const avgP = strokes.length ? strokes.reduce((s, x) => s + x.p, 0) / strokes.length : 0;
  const avgSpm = strokes.length ? strokes.reduce((s, x) => s + x.spm, 0) / strokes.length : 0;
  const qs = strokes.filter((x) => x.q != null).map((x) => x.q as number);
  const avgQ = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : null;
  const inZone = strokes.length ? (100 * strokes.filter((x) => x.inZone).length) / strokes.length : 0;
  const dist = g.dispDist, secs = g.elapsed;
  let title = aborted ? 'Training beendet' : 'Geschafft!';
  const tr = g.test && g.test.result;
  if (g.test) title = tr ? `Leistungstest: ${tr.map} W` : 'Leistungstest abgebrochen (zu früh – erst ab Stufe 2 auswertbar)';
  let test: RunResult['test'] = null;
  if (tr) {
    const prev = tests()[0];
    test = { ...tr, delta: prev ? tr.map - prev.map : null };
  }
  const cards: [string, string | number][] = [
    ['Zeit', fmtTime(secs)], ['Strecke', fmtDist(dist)], ['Ø Leistung', Math.round(avgP) + ' W'],
    ['Ø /500 m', secs > 0 && dist > 0 ? fmtTime((500 * secs) / dist) : '–'], ['Ø Zugrate', avgSpm.toFixed(1)],
    ['Züge', strokes.length], ['kcal', Math.round(g.kcal)], ['Punkte', g.score], ['Im Ziel', Math.round(inZone) + ' %'],
    ['Ø Technik', avgQ != null ? Math.round(avgQ) + ' / 100' : '–'],
  ];
  const plan = g.plan!;
  const rows: SegmentRow[] = [];
  plan.segs.forEach((s, i) => {
    const st = g.segStats[i];
    if (!st.strokes) return;
    rows.push({ label: s.label, target: `${s.watt} W · ${s.spm}`, actual: `${Math.round(st.pSum / st.strokes)} W · ${(st.spmSum / st.strokes).toFixed(1)}`, inZone: `${Math.round((100 * st.inZone) / st.strokes)} %` });
  });
  const top = topIssue(analyses);
  const tip = g.bestCurve ? `Bester Zug: ${g.bestCurve.score} / 100. ` + (top ? `Häufigstes Thema: ${ISSUES[top[0]].text}` : 'Keine wiederkehrenden Technikfehler – stark!') : 'Keine Kraftkurven empfangen.';

  // Referenzleistung vorschlagen (aus den Dauer-Abschnitten)
  let sum = 0, n = 0;
  plan.segs.forEach((s, i) => { const st = g.segStats[i]; if (['base', 'work'].includes(s.kind) && st.strokes >= 10) { sum += st.pSum / st.strokes / s.pf; n++; } });
  let refSuggestion: RunResult['refSuggestion'] = null;
  if (tr) {
    refSuggestion = { value: tr.ref, label: `Trainingspläne auf dieses Ergebnis einstellen: Dauerleistung ${tr.ref} W (bisher ${currentRef} W)`, saved: 'Gespeichert ✓ – alle Pläne nutzen jetzt deine Testwerte' };
  } else if (n && !g.test) {
    const sug = Math.round(sum / n / 5) * 5;
    if (Math.abs(sug - currentRef) / currentRef > 0.08 && inZone < 90) {
      refSuggestion = { value: sug, label: `Dauerleistung auf ${sug} W anpassen (bisher ${currentRef} W)`, saved: 'Gespeichert ✓' };
    }
  }

  // speichern (Test zuerst – die Veränderung oben bezieht sich auf den vorherigen Test)
  if (tr) saveTest(tr);
  if (secs > 30) {
    saveRun({
      date: new Date().toISOString(), key: g.key, label: planLabel(g.mode, g.amount, g.intensity), complete: !aborted,
      secs: Math.round(secs), dist: Math.round(dist), avgP: Math.round(avgP), score: g.score, quality: avgQ != null ? Math.round(avgQ) : null,
      inZone: Math.round(inZone), strokes: strokes.length, kcal: Math.round(g.kcal), track: g.track,
      // jede Zeile: [Zeit s, Watt, Zugrate, Technik, Zug s, Erholung s, Abschnitt, Kraftkurve N (24 Punkte), Befunde]
      strokeData: strokes.map((x) => [Math.round(x.t * 10) / 10, Math.round(x.p), Math.round(x.spm * 10) / 10, x.q, Math.round((x.dr || 0) * 100) / 100, Math.round((x.rc || 0) * 100) / 100, x.seg, x.c, x.is]),
    });
  }
  return { aborted, title, test, cards, rows, bestCurve: g.bestCurve, tip, refSuggestion };
}
