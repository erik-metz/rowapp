"use client";
/** The last three workouts (stored locally) and a link to the full history with the fitness-test trend. */
import Link from "next/link";
import { fmtTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/useI18n";
import { history } from "@/lib/training/history";
import { runLabel } from "@/lib/training/labels";
import { IconList } from "./icons";

export default function HistoryTeaser() {
  const { m, fmt } = useI18n();
  const runs = history().slice(0, 3);
  if (!runs.length) return null;
  return (
    <section className="st-history card" id="history-card" aria-labelledby="history-title">
      <div className="st-history-head">
        <h2 id="history-title"><span className="st-group-icon" aria-hidden><IconList /></span>{m.history.title}</h2>
        <Link href="/history" id="history-link">{m.start.allHistory} →</Link>
      </div>
      <ul className="st-runs">
        {runs.map((r, i) => (
          <li key={r.date + i}>
            <span className="st-run-date">{fmt.date(r.date)}</span>
            <b className="st-run-label">{runLabel(r, m, fmt)}{r.complete ? "" : m.history.aborted}</b>
            <span className="st-run-nums">{fmtTime(r.secs)} · {fmt.dist(r.dist)} · {r.score} {m.start.points}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
