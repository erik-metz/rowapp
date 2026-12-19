/** Evaluation at the end of a workout and saving to the local history. Behaviour unchanged from prototype/app.js (showResult). */
import { fmtTime, type Fmt } from '../format';
import type { CurveAnalysis } from '../analysis/curve';
import { topIssue } from '../analysis/curve';
import type { Messages } from '../i18n/locales/en';
import type { GameState } from './game';
import type { TestResult } from './fitnessTest';
import { saveRun, saveSimRun, saveTest, tests, type HistoryRun } from './history';
import { planLabel, segLabel } from './labels';
import { TECH_SCORED } from './plan';
import { hrSummary, hrZone, HR_ZONES } from './heartRate';
import type { DrillDone } from '../technique/engine';
import type { CheckKind, DrillId } from '../technique/catalog';

/** A drill done in a workout, as stored with the run (`HistoryRun.drills`, synced to `Workout.drills`). */
export interface DrillRecord {
  id: DrillId;
  /** plan time (s) when it started, how long it ran (s), strokes rowed */
  start: number; duration: number; strokes: number;
  /** how it was measured and the measured value (see technique/check.ts), null for feel drills */
  check: CheckKind | null; value: number | null;
  result: 'good' | 'retry' | null;
  points: number;
}
export const drillRecords = (done: DrillDone[]): DrillRecord[] => done.map((d) => ({
  id: d.id, start: Math.round(d.start), duration: Math.round(d.dur), strokes: d.strokes,
  check: d.check ?? null, value: d.value ?? null, result: d.ok == null ? null : d.ok ? 'good' : 'retry', points: d.points ?? 0,
}));

/** One line of the "Technique drills" section on the result screen. */
export interface DrillRow { name: string; result: string; ok: boolean | null; measured: string; points: number }

export function drillRows(records: DrillRecord[], m: Messages, fmt: Fmt): DrillRow[] {
  const T = m.technique.ui;
  return records.map((r) => ({
    name: m.technique.names[r.id],
    ok: r.result == null ? null : r.result === 'good',
    result: r.result == null ? T.outcomes.done : T.outcomes[r.result],
    measured: r.check && r.value != null ? T.measured[r.check](fmt.num(r.value, r.check === 'pause' || r.check === 'ratio' || r.check === 'rate' ? 1 : 0)) : T.feelOnly,
    points: r.points,
  }));
}

export interface SegmentRow {
  label: string; target: string; actual: string; inZone: string;
  /** numbers for the bars on the result screen */
  kind: string; targetW: number; actualW: number; inZonePct: number;
}
/** Comparison with the best run of the same plan (the ghost boat): `time` = seconds faster (+) / slower (−) over
 *  the distance, `dist` = metres further (+) / shorter (−) in the time. */
export interface Compare { kind: 'time' | 'dist'; delta: number }
export interface RunResult {
  aborted: boolean;
  title: string;
  test: (TestResult & { delta: number | null }) | null;
  cards: [string, string | number][];
  rows: SegmentRow[];
  bestCurve: CurveAnalysis | null;
  /** HTML as in the prototype (with <b>) */
  tip: string;
  /** suggested steady power (button) or null */
  refSuggestion: { value: number; label: string; saved: string } | null;
  /** simulated: kept out of the history and the account */
  sim: boolean;
  /** technique drills done (Plan 10.5); empty without technique */
  drills: DrillRow[];
  /** plan label, e.g. "30 min · Moderate" */
  label: string;
  /** the four key numbers at the top */
  hero: { secs: number; dist: number; avgP: number; inZone: number };
  /** vs. the best run of the same plan; null for the first run, tests and unfinished runs */
  compare: Compare | null;
  /** heart rate: average, maximum and the share of strokes in zones 1–5 (null without a strap; zones null without a maximum) */
  hr: { avg: number; max: number; zones: number[] | null } | null;
}

/** `meta` is stored with the run (client id and start time for the account sync). */
export function summarize(g: GameState, analyses: (CurveAnalysis | null)[], aborted: boolean, currentRef: number, m: Messages, fmt: Fmt,
  meta: Pick<HistoryRun, 'id' | 'startedAt'> = {}, sim = false, maxHr: number | null = null, restHr: number | null = null): RunResult {
  const strokes = g.strokeLog;
  const avgP = strokes.length ? strokes.reduce((s, x) => s + x.p, 0) / strokes.length : 0;
  const avgSpm = strokes.length ? strokes.reduce((s, x) => s + x.spm, 0) / strokes.length : 0;
  // technique average: only strokes rowed for real (no warm-up, cool-down or drills); all strokes if there are none
  const withQ = strokes.filter((x) => x.q != null), main = withQ.filter((x) => !x.drill && TECH_SCORED(x.seg));
  const qs = (main.length ? main : withQ).map((x) => x.q as number);
  const avgQ = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : null;
  // technique drill strokes do not count against "on target" (Plan 10)
  const rated = strokes.filter((x) => !x.drill);
  const inZone = rated.length ? (100 * rated.filter((x) => x.inZone).length) / rated.length : 0;
  const dist = g.dispDist, secs = g.elapsed;
  let title = aborted ? m.result.ended : m.result.done;
  const tr = g.test && g.test.result;
  if (g.test) title = tr ? m.result.testTitle(tr.map) : g.test.hrLost ? m.result.testHrLost : m.result.testAborted;
  let test: RunResult['test'] = null;
  if (tr) {
    const prev = tests()[0];
    test = { ...tr, delta: prev ? tr.map - prev.map : null };
  }
  const c = m.result.cards;
  const cards: [string, string | number][] = [
    [c.time, fmtTime(secs)], [c.distance, fmt.dist(dist)], [c.avgPower, Math.round(avgP) + ' W'],
    [c.avgPace, secs > 0 && dist > 0 ? fmtTime((500 * secs) / dist) : '–'], [c.avgRate, fmt.num(avgSpm, 1)],
    [c.strokes, strokes.length], [c.kcal, Math.round(g.kcal)], [c.points, g.score], [c.inZone, Math.round(inZone) + ' %'],
    [c.avgTechnique, avgQ != null ? Math.round(avgQ) + ' / 100' : '–'],
  ];
  const hr = hrSummary(strokes.map((x) => x.hr));
  if (hr) cards.push([m.heartRate.avg, hr.avg + ' ' + m.heartRate.bpm], [m.heartRate.max, hr.max + ' ' + m.heartRate.bpm]);
  const plan = g.plan!;
  const rows: SegmentRow[] = [];
  plan.segs.forEach((s, i) => {
    const st = g.segStats[i];
    if (!st.strokes) return;
    const actualW = Math.round(st.pSum / st.strokes), inZonePct = Math.round((100 * st.inZone) / st.strokes);
    rows.push({ label: segLabel(s, m), target: `${s.watt} W · ${s.spm}`, actual: `${actualW} W · ${fmt.num(st.spmSum / st.strokes, 1)}`, inZone: `${inZonePct} %`,
      kind: s.kind, targetW: s.watt, actualW, inZonePct });
  });
  const top = topIssue(analyses);
  const tip = g.bestCurve ? m.result.tipBest(g.bestCurve.score) + (top ? m.result.tipTop(m.coach.issues[top[0]].text) : m.result.tipNone) : m.result.tipNoCurves;

  // suggest a reference power (from the steady segments)
  let sum = 0, n = 0;
  plan.segs.forEach((s, i) => { const st = g.segStats[i]; if (['base', 'work'].includes(s.kind) && st.strokes >= 10) { sum += st.pSum / st.strokes / s.pf; n++; } });
  let refSuggestion: RunResult['refSuggestion'] = null;
  if (tr) {
    refSuggestion = { value: tr.ref, label: m.result.refFromTest(tr.ref, currentRef), saved: m.result.refFromTestSaved };
  } else if (n && !g.test) {
    const sug = Math.round(sum / n / 5) * 5;
    if (Math.abs(sug - currentRef) / currentRef > 0.08 && inZone < 90) {
      refSuggestion = { value: sug, label: m.result.refAdjust(sug, currentRef), saved: m.result.refSaved };
    }
  }

  const drills = g.tech ? drillRecords(g.tech.done) : [];

  // save (test first – the change above refers to the previous test)
  if (tr && !sim) saveTest(tr);
  if (secs > 30) {
    (sim ? saveSimRun : saveRun)({
      ...meta,
      date: new Date().toISOString(), key: g.key, label: planLabel(g.mode, g.amount, g.intensity, m, fmt), complete: !aborted,
      secs: Math.round(secs), dist: Math.round(dist), avgP: Math.round(avgP), score: g.score, quality: avgQ != null ? Math.round(avgQ) : null,
      inZone: Math.round(inZone), strokes: strokes.length, kcal: Math.round(g.kcal), track: g.track,
      ...(hr ? { avgHr: hr.avg, maxHr: hr.max } : {}),
      ...(g.tech ? { drills } : {}),
      ...(sim && tr ? { test: tr } : {}),
      // each row: [time s, watts, stroke rate, technique, drive s, recovery s, segment kind, force curve N (24 points), issues, heart rate]
      strokeData: strokes.map((x) => [Math.round(x.t * 10) / 10, Math.round(x.p), Math.round(x.spm * 10) / 10, x.q, Math.round((x.dr || 0) * 100) / 100, Math.round((x.rc || 0) * 100) / 100, x.seg, x.c, x.is, x.hr ?? null]),
    });
  }
  // a simulated workout never changes the steady power
  // comparison with the best run of the same plan (only finished runs of a fixed plan)
  let compare: Compare | null = null;
  const best = g.bestGhost;
  if (best && best.complete && !aborted && !g.test) {
    compare = g.mode === 'dist' ? { kind: 'time', delta: Math.round(best.secs - secs) } : { kind: 'dist', delta: Math.round(dist - best.dist) };
  }
  // time in heart-rate zones (by strokes)
  let hrOut: RunResult['hr'] = null;
  if (hr) {
    let zones: number[] | null = null;
    if (maxHr) {
      const z = HR_ZONES.map(() => 0); let n = 0;
      strokes.forEach((x) => { if (typeof x.hr === 'number' && x.hr > 0) { n++; const k = hrZone(x.hr, maxHr, restHr); if (k) z[k - 1]++; } });
      zones = n ? z.map((v) => v / n) : null;
    }
    hrOut = { avg: hr.avg, max: hr.max, zones };
  }
  return { aborted, title, test, cards, rows, bestCurve: g.bestCurve, tip, refSuggestion: sim ? null : refSuggestion, drills: drillRows(drills, m, fmt), sim,
    label: planLabel(g.mode, g.amount, g.intensity, m, fmt), hero: { secs, dist, avgP, inZone }, compare, hr: hrOut };
}
