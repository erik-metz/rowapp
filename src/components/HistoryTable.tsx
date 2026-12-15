import { fmtTime } from "@/lib/format";
import type { HistoryRun } from "@/lib/training/history";
import { runLabel } from "@/lib/training/labels";
import { runHr } from "@/lib/training/heartRate";
import { useI18n } from "@/lib/i18n/useI18n";

/** Recent workouts (stored locally). */
export default function HistoryTable({ runs }: { runs: HistoryRun[] }) {
  const { m, fmt } = useI18n();
  if (!runs.length) return null;
  const h = m.history;
  const shown = runs.slice(0, 10);
  // heart-rate column only once a workout has heart-rate data (older entries have none)
  const hrs = shown.map((r) => runHr(r));
  const withHr = hrs.some((x) => x);
  return (
    <div className="card" id="history-card" style={{ marginTop: 18 }}>
      <h2>{h.title}</h2>
      <div id="history">
        <table>
          <tbody>
            <tr><th>{h.date}</th><th>{h.workout}</th><th>{h.time}</th><th>{h.distance}</th><th>{h.avgW}</th><th>{h.technique}</th><th>{h.points}</th>{withHr && <th>{m.heartRate.history}</th>}</tr>
            {shown.map((r, i) => (
              <tr key={r.date + i}>
                <td>{fmt.dayTime(r.date)}</td>
                <td>{runLabel(r, m, fmt)}{r.complete ? "" : h.aborted}</td><td>{fmtTime(r.secs)}</td><td>{fmt.dist(r.dist)}</td>
                <td>{r.avgP}</td><td>{r.quality ?? "–"}</td><td>{r.score}</td>
                {withHr && <td>{hrs[i] ? `${hrs[i].avg} / ${hrs[i].max}` : "–"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
