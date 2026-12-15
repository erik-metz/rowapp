"use client";
/** History: weekly/monthly totals, the list of workouts, workout detail and the fitness-test trend.
 *  Signed in: from the database; signed out: from this browser. */
import { useCallback, useEffect, useState } from "react";
import { fmtTime } from "@/lib/format";
import { api, forgetLocal } from "@/lib/account/sync";
import { localDetail, localSummary, localTestSummary, periodTotals, type Period } from "@/lib/account/historyStats";
import type { TestSummary, WorkoutDetail, WorkoutSummary } from "@/lib/account/workoutRow";
import { history, localRunId, setHistory, tests } from "@/lib/training/history";
import { runLabel } from "@/lib/training/labels";
import { useI18n } from "@/lib/i18n/useI18n";
import { TestTrend } from "../ZoneTable";
import { useAccount } from "../account/useAccount";
import WorkoutView from "./WorkoutView";
import LineChart from "./LineChart";

interface Data { workouts: WorkoutSummary[]; tests: TestSummary[] }

export default function HistoryPage() {
  const { m } = useI18n();
  const h = m.historyPage;
  const { user, ready } = useAccount();
  const signedIn = !!user;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const [rev, setRev] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (user === undefined || (user && !ready)) return;
    if (!user) {
      Promise.resolve().then(() => {
        if (alive) setData({ workouts: history().map(localSummary), tests: tests().map(localTestSummary) });
      });
    } else {
      Promise.all([api<{ workouts: WorkoutSummary[] }>("/api/workouts"), api<{ tests: TestSummary[] }>("/api/tests")]).then(([w, t]) => {
        if (!alive) return;
        if (!w.ok || !t.ok) { setError(true); return; }
        setData({ workouts: w.data?.workouts ?? [], tests: t.data?.tests ?? [] });
      });
    }
    return () => { alive = false; };
  }, [user, ready, rev]);

  const loadDetail = useCallback(async (id: string): Promise<WorkoutDetail | null> => {
    if (!signedIn) {
      const run = history().find((r) => localRunId(r) === id);
      return run ? localDetail(run) : null;
    }
    const r = await api<{ workout: WorkoutDetail }>(`/api/workouts/${encodeURIComponent(id)}`);
    return r.data?.workout ?? null;
  }, [signedIn]);
  const remove = async (id: string) => {
    if (!window.confirm(h.deleteConfirm)) return;
    if (signedIn) {
      const r = await api(`/api/workouts/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!r.ok && r.status !== 404) return;
    } else {
      setHistory(history().filter((r) => localRunId(r) !== id));
    }
    forgetLocal(id);
    setSelected(null); setRev(rev + 1);
  };

  if (error) return <p className="err">{h.loadError}</p>;
  if (!data) return <p className="muted">{h.loading}</p>;

  return (
    <>
      <h1 style={{ fontSize: 30, margin: "0 0 4px" }}>{h.title}</h1>
      <p className="muted" style={{ marginTop: 0 }}>{signedIn ? h.synced : h.local}</p>
      {selected ? (
        <WorkoutView id={selected} load={loadDetail} onBack={() => setSelected(null)} onDelete={() => remove(selected)} />
      ) : (
        <>
          <Totals workouts={data.workouts} />
          <WorkoutList workouts={data.workouts} onOpen={setSelected} />
          <TestsCard tests={data.tests} />
        </>
      )}
    </>
  );
}

function Totals({ workouts }: { workouts: WorkoutSummary[] }) {
  const { m, fmt } = useI18n();
  const h = m.historyPage;
  const [by, setBy] = useState<Period>("week");
  if (!workouts.length) return null;
  const rows = periodTotals(workouts, by).slice(0, 8);
  const month = new Intl.DateTimeFormat(fmt.tag, { month: "long", year: "numeric" });
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>{h.totals}</h2>
        <div className="row">
          {(["week", "month"] as const).map((p) => (
            <button key={p} type="button" className={"chip" + (by === p ? " on" : "")} onClick={() => setBy(p)}>{h[p]}</button>
          ))}
        </div>
      </div>
      <table>
        <tbody>
          <tr><th>{h.period}</th><th>{h.workouts}</th><th>{h.time}</th><th>{h.distance}</th><th>{h.kcal}</th></tr>
          {rows.map((r) => (
            <tr key={r.start}>
              <td>{by === "month" ? month.format(new Date(r.start)) : fmt.date(r.start)}</td>
              <td>{r.workouts}</td><td>{fmtTime(r.secs)}</td><td>{fmt.dist(r.dist)}</td><td>{Math.round(r.kcal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WorkoutList({ workouts, onOpen }: { workouts: WorkoutSummary[]; onOpen: (id: string) => void }) {
  const { m, fmt } = useI18n();
  const h = m.historyPage, t = m.history;
  const [shown, setShown] = useState(30);
  if (!workouts.length) return <div className="card"><p style={{ margin: 0 }}>{h.empty}</p></div>;
  return (
    <div className="card">
      <h2>{h.list}</h2>
      <table>
        <tbody>
          <tr><th>{t.date}</th><th>{t.workout}</th><th>{t.time}</th><th>{t.distance}</th><th>{t.avgW}</th><th>{t.technique}</th><th>{t.points}</th></tr>
          {workouts.slice(0, shown).map((w) => (
            <tr key={w.id} className="click" tabIndex={0} onClick={() => onOpen(w.id)} onKeyDown={(e) => { if (e.key === "Enter") onOpen(w.id); }}>
              <td>{fmt.dayTime(w.endedAt ?? w.startedAt)}</td>
              <td>{runLabel({ key: w.key, label: w.label ?? "" }, m, fmt)}{w.status !== "finished" ? h.unfinished : w.complete ? "" : t.aborted}</td>
              <td>{fmtTime(w.durationS)}</td><td>{fmt.dist(w.distanceM)}</td><td>{w.avgWatts ?? "–"}</td><td>{w.quality ?? "–"}</td><td>{w.points ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {workouts.length > shown && <button type="button" style={{ marginTop: 12 }} onClick={() => setShown(shown + 30)}>{h.more}</button>}
    </div>
  );
}

function TestsCard({ tests: list }: { tests: TestSummary[] }) {
  const { m } = useI18n();
  const h = m.historyPage;
  const chron = [...list].reverse();
  return (
    <div className="card">
      <h2>{h.tests}</h2>
      {!list.length ? <p style={{ margin: 0 }}>{h.noTests}</p> : (
        <>
          {list.length > 1 && <LineChart xs={chron.map((t) => Date.parse(t.date))} ys={chron.map((t) => t.map)} color="var(--accent)" label={m.tests.map + " (W)"} />}
          <TestTrend tests={list} />
        </>
      )}
    </div>
  );
}
