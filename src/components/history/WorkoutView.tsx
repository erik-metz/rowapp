"use client";
/** One workout: summary, watts/stroke rate/heart rate/technique over time, segments and the best and worst force curve. */
import { useEffect, useRef, useState } from "react";
import { fmtTime } from "@/lib/format";
import { bestWorstCurve, segmentsFromStrokes, strokeSeries } from "@/lib/account/historyStats";
import type { WorkoutDetail } from "@/lib/account/workoutRow";
import { runLabel } from "@/lib/training/labels";
import type { SegName } from "@/lib/training/plan";
import { attach, fit, makeView } from "@/lib/ui/canvas";
import { drawCurveInto } from "@/lib/ui/forceChart";
import { useI18n } from "@/lib/i18n/useI18n";
import LineChart from "./LineChart";

export default function WorkoutView({ id, load, onBack, onDelete }: {
  id: string; load: (id: string) => Promise<WorkoutDetail | null>; onBack: () => void; onDelete: () => void;
}) {
  const { m, fmt } = useI18n();
  const h = m.historyPage, c = m.result.cards;
  const [w, setW] = useState<WorkoutDetail | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    load(id).then((d) => { if (alive) setW(d); });
    return () => { alive = false; };
  }, [id, load]);

  const head = (
    <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
      <button type="button" onClick={onBack}>{h.allWorkouts}</button>
      {w && <button type="button" className="danger" onClick={onDelete}>{h.delete}</button>}
    </div>
  );
  if (w === undefined) return <>{head}<p className="muted">{h.loading}</p></>;
  if (w === null) return <>{head}<p className="err">{h.loadError}</p></>;

  const rows = w.strokeData;
  const s = strokeSeries(rows);
  const segs = segmentsFromStrokes(rows);
  const curves = bestWorstCurve(rows);
  const hrT = w.track.map((p) => p[0]);
  const cards: [string, string | number][] = [
    [c.time, fmtTime(w.durationS)], [c.distance, fmt.dist(w.distanceM)], [c.avgPower, w.avgWatts != null ? w.avgWatts + " W" : "–"],
    [c.avgPace, w.durationS > 0 && w.distanceM > 0 ? fmtTime((500 * w.durationS) / w.distanceM) : "–"],
    [c.avgRate, w.avgSpm != null ? fmt.num(w.avgSpm, 1) : "–"], [c.strokes, w.strokes], [c.kcal, w.kcal ?? "–"], [c.points, w.points ?? "–"],
    [c.inZone, w.inZone != null ? w.inZone + " %" : "–"], [c.avgTechnique, w.quality != null ? w.quality + " / 100" : "–"],
  ];
  if (w.avgHr) cards.push([h.heartRate, `${w.avgHr} / ${w.maxHr ?? "–"}`]);

  return (
    <>
      {head}
      <h2 style={{ fontSize: 22, margin: "0 0 12px" }}>
        {runLabel({ key: w.key, label: w.label ?? "" }, m, fmt)} · {fmt.dayTime(w.endedAt ?? w.startedAt)}
        {w.status !== "finished" ? h.unfinished : w.complete ? "" : m.history.aborted}
      </h2>
      <div className="grid" style={{ marginBottom: 18 }}>
        {cards.map(([l, v]) => <div className="m" key={l}><label>{l}</label><div>{v}</div></div>)}
      </div>
      {!rows.length ? <div className="card"><p style={{ margin: 0 }}>{h.noStrokes}</p></div> : (
        <>
          <div className="card">
            <h2>{h.overTime}</h2>
            <div className="chart-row">
              <LineChart xs={s.t} ys={s.watts} color="var(--accent)" label={h.power} />
              <LineChart xs={s.t} ys={s.spm} color="var(--base)" label={h.rate} digits={1} />
              {/* heart rate per stroke; older uploads only had it as a time series */}
              {s.hr.some((x) => x > 0) ? <LineChart xs={s.t} ys={s.hr} color="var(--bad)" label={h.heartRate} />
                : w.hr.some((x) => x > 0) && <LineChart xs={hrT} ys={w.hr} color="var(--bad)" label={h.heartRate} />}
              {s.q.some((x) => x > 0) && <LineChart xs={s.t} ys={s.q} color="var(--cool)" label={h.techniqueChart} />}
            </div>
          </div>
          {segs.length > 0 && (
            <div className="card">
              <h2>{h.segments}</h2>
              <table>
                <tbody>
                  <tr><th>{h.segment}</th><th>{h.duration}</th><th>{h.avgW}</th><th>{h.avgRate}</th><th>{h.technique}</th></tr>
                  {segs.map((g, i) => (
                    <tr key={i}>
                      <td>{m.segName[g.kind as SegName] ?? g.kind}</td><td>{fmtTime(g.end - g.start)}</td><td>{g.avgW}</td>
                      <td>{fmt.num(g.avgSpm, 1)}</td><td>{g.avgQ ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {curves && (
            <div className="card">
              <h2>{h.curves}</h2>
              <div className="chart-row">
                <Curve curve={curves.best.curve} title={h.bestCurve(curves.best.score)} />
                <Curve curve={curves.worst.curve} title={h.worstCurve(curves.worst.score)} />
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

function Curve({ curve, title }: { curve: number[]; title: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { m } = useI18n();
  useEffect(() => {
    const v = makeView();
    attach(v, ref.current!); fit(v);
    drawCurveInto(v, [curve], { ideal: true, zones: true, prev: false }, m);
  }, [curve, m]);
  return (
    <figure style={{ margin: 0 }}>
      <figcaption className="muted" style={{ fontSize: 14 }}>{title}</figcaption>
      <canvas ref={ref} className="curve-canvas" />
    </figure>
  );
}
