"use client";
/** History: weekly/monthly totals, the list of workouts, workout detail and the fitness-test trend.
 *  Signed in: from the database; signed out: from this browser. */
import { useCallback, useEffect, useState } from "react";
import { fmtTime } from "@/lib/format";
import { api, deleteItems } from "@/lib/account/sync";
import { localDetail, localSummary, localTestSummary, periodTotals, type Period } from "@/lib/account/historyStats";
import type { TestSummary, WorkoutDetail, WorkoutSummary } from "@/lib/account/workoutRow";
import { history, localRunId, tests } from "@/lib/training/history";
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
  const [failed, setFailed] = useState(false);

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
  /** Delete workouts or tests after asking; returns true when everything was deleted. */
  const remove = async (kind: "runs" | "tests", ids: string[]) => {
    const ask = kind === "tests" ? h.deleteTestConfirm : ids.length === 1 ? h.deleteConfirm : h.deleteManyConfirm(ids.length);
    if (!ids.length || !window.confirm(ask)) return false;
    const left = await deleteItems(kind, ids);
    setFailed(left.length > 0);
    if (kind === "runs" && selected && !left.includes(selected)) setSelected(null);
    setRev((n) => n + 1);
    return left.length === 0;
  };

  if (error) return <p className="err">{h.loadError}</p>;
  if (!data) return <p className="muted">{h.loading}</p>;

  return (
    <>
      <h1 style={{ fontSize: 30, margin: "0 0 4px" }}>{h.title}</h1>
      <p className="muted" style={{ marginTop: 0 }}>{signedIn ? h.synced : h.local}</p>
      {failed && <p className="err">{h.deleteFailed}</p>}
      {selected ? (
        <WorkoutView id={selected} load={loadDetail} onBack={() => setSelected(null)} onDelete={() => remove("runs", [selected])} />
      ) : (
        <>
          <Totals workouts={data.workouts} />
          <WorkoutList workouts={data.workouts} onOpen={setSelected} onDelete={(ids) => remove("runs", ids)} />
          <TestsCard tests={data.tests} onDelete={(id) => remove("tests", [id])} />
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

function WorkoutList({ workouts, onOpen, onDelete }: {
  workouts: WorkoutSummary[]; onOpen: (id: string) => void; onDelete: (ids: string[]) => Promise<boolean>;
}) {
  const { m, fmt } = useI18n();
  const h = m.historyPage, t = m.history;
  const [shown, setShown] = useState(30);
  /** selection mode: tick workouts and delete them together (e.g. test rows from trying the app) */
  const [picked, setPicked] = useState<Set<string> | null>(null);
  if (!workouts.length) return <div className="card"><p style={{ margin: 0 }}>{h.empty}</p></div>;
  const visible = workouts.slice(0, shown);
  const toggle = (id: string) => {
    const next = new Set(picked); if (next.has(id)) next.delete(id); else next.add(id); setPicked(next);
  };
  const allPicked = !!picked && visible.every((w) => picked.has(w.id));
  const open = (id: string) => (picked ? toggle(id) : onOpen(id));
  return (
    <div className="card">
      <div className="hist-head">
        <h2>{h.list}</h2>
        {picked ? (
          <div className="row">
            <button type="button" onClick={() => setPicked(allPicked ? new Set() : new Set(visible.map((w) => w.id)))}>{allPicked ? h.selectNone : h.selectAll}</button>
            <button type="button" className="danger" disabled={!picked.size}
              onClick={async () => { if (await onDelete([...picked])) setPicked(null); }}>{h.deleteSelected(picked.size)}</button>
            <button type="button" onClick={() => setPicked(null)}>{h.cancel}</button>
          </div>
        ) : <button type="button" id="hist-select" onClick={() => setPicked(new Set())}>{h.select}</button>}
      </div>
      <table>
        <tbody>
          <tr>{picked && <th aria-hidden />}<th>{t.date}</th><th>{t.workout}</th><th>{t.time}</th><th>{t.distance}</th><th>{t.avgW}</th><th>{t.technique}</th><th>{t.points}</th></tr>
          {visible.map((w) => (
            <tr key={w.id} className={"click" + (picked?.has(w.id) ? " picked" : "")} tabIndex={0} onClick={() => open(w.id)} onKeyDown={(e) => { if (e.key === "Enter") open(w.id); }}>
              {picked && <td className="hist-check"><input type="checkbox" aria-label={h.select} checked={picked.has(w.id)} onChange={() => toggle(w.id)} onClick={(e) => e.stopPropagation()} /></td>}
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

function TestsCard({ tests: list, onDelete }: { tests: TestSummary[]; onDelete: (id: string) => Promise<boolean> }) {
  const { m, fmt } = useI18n();
  const h = m.historyPage;
  const chron = [...list].reverse();
  return (
    <div className="card">
      <h2>{h.tests}</h2>
      {!list.length ? <p style={{ margin: 0 }}>{h.noTests}</p> : (
        <>
          {list.length > 1 && <LineChart xs={chron.map((t) => Date.parse(t.date))} ys={chron.map((t) => t.map)} color="var(--accent)" label={m.tests.map + " (W)"} />}
          <TestTrend tests={list} />
          <table style={{ marginTop: 12 }}>
            <tbody>
              <tr><th>{m.history.date}</th><th>{m.tests.map}</th><th>{m.tests.ftp}</th><th aria-hidden /></tr>
              {list.map((x) => (
                <tr key={x.id}>
                  <td>{fmt.dayTime(x.date)}</td><td>{x.map} W</td><td>{x.ftp} W</td>
                  <td style={{ textAlign: "right" }}><button type="button" className="hist-del" onClick={() => onDelete(x.id)}>{h.delete}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
