import { fmtDist, fmtTime } from "@/lib/format";
import type { HistoryRun } from "@/lib/training/history";

/** Letzte Trainings (lokal gespeichert). */
export default function HistoryTable({ runs }: { runs: HistoryRun[] }) {
  if (!runs.length) return null;
  return (
    <div className="card" id="history-card" style={{ marginTop: 18 }}>
      <h2>Letzte Trainings</h2>
      <div id="history">
        <table>
          <tbody>
            <tr><th>Datum</th><th>Training</th><th>Zeit</th><th>Strecke</th><th>Ø W</th><th>Technik</th><th>Punkte</th></tr>
            {runs.slice(0, 10).map((r, i) => (
              <tr key={r.date + i}>
                <td>
                  {new Date(r.date).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" })}{" "}
                  {new Date(r.date).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}
                </td>
                <td>{r.label}{r.complete ? "" : " (abgebrochen)"}</td><td>{fmtTime(r.secs)}</td><td>{fmtDist(r.dist)}</td>
                <td>{r.avgP}</td><td>{r.quality ?? "–"}</td><td>{r.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
