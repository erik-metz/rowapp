"use client";
/** Plan preview: the colour timeline with its legend and the key numbers as tiles (duration, coach boat, sprints,
 *  main target, personal best). For the fitness test: its steps, how it works, the safety note and the trend. */
import { fmtPace, fmtTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/useI18n";
import { makePlan, planKey, type Plan } from "@/lib/training/plan";
import { bestRun, tests } from "@/lib/training/history";
import { settings } from "@/lib/training/settings";
import { planSlots } from "@/lib/technique/slots";
import { techKey } from "@/lib/technique/settings";
import PlanTimeline from "../PlanTimeline";
import { TestTrend } from "../ZoneTable";

function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "coach" }) {
  return (
    <div className="st-stat" data-tone={tone}>
      <span className="st-stat-label">{label}</span>
      <b className="st-stat-value">{value}</b>
      {sub && <span className="st-stat-sub">{sub}</span>}
    </div>
  );
}

export default function PlanPreview() {
  const { m } = useI18n();
  const isTest = settings.mode === "test";
  const plan = makePlan(settings.mode, settings.amount, settings.intensity, settings.ref);
  const slots = isTest ? [] : planSlots(plan, settings.technique);

  return (
    <div className="st-plan" id="plan">
      <h3 className="st-sub">{m.setup.plan}</h3>
      <PlanTimeline plan={plan} id="plan-preview" slots={slots} />
      <div className="legend">
        {isTest ? (
          <>
            <span><i style={{ background: "var(--warm)" }} />{m.segName.warm}</span>
            <span><i style={{ background: "var(--sprint)" }} />{m.segName.step}</span>
          </>
        ) : (
          <>
            <span><i style={{ background: "var(--warm)" }} />{m.segName.warm}</span>
            <span><i style={{ background: "var(--base)" }} />{m.segName.base}</span>
            <span><i style={{ background: "var(--sprint)" }} />{m.setup.legendWork}</span>
            <span><i style={{ background: "var(--rest)" }} />{m.segName.rest}</span>
            <span><i style={{ background: "var(--cool)" }} />{m.segName.cool}</span>
            {slots.length > 0 && <span><i className="tech" />{m.technique.ui.legend}</span>}
          </>
        )}
      </div>
      {isTest ? <TestInfo plan={plan} /> : <PlanStats plan={plan} />}
      {!isTest && slots.length > 0 && <p className="st-hint" id="tech-planned">{m.technique.ui.planned(slots.length)}</p>}
    </div>
  );
}

function PlanStats({ plan }: { plan: Plan }) {
  const { m, fmt } = useI18n();
  const S = m.start;
  const main = plan.segs.find((s) => s.kind === "base" || s.kind === "work");
  const sprint = plan.segs.find((s) => s.kind === "sprint");
  const best = settings.best ? bestRun(techKey(planKey(settings.mode, settings.amount, settings.intensity), settings.technique)) : null;
  return (
    <>
      <div className="st-stats" id="plan-text">
        <Stat label={S.duration} value={fmtTime(plan.total)} sub={S.phases(fmtTime(plan.warm), fmtTime(plan.cool))} />
        <Stat label={S.coachBoat} value={fmt.dist(plan.coachTotal)} tone="coach" />
        {plan.nSprint > 0 && sprint && (
          <Stat label={m.segName[sprint.name]} value={S.sprints(plan.nSprint, Math.round(sprint.dur))} sub={`${sprint.watt} W · ${sprint.spm}${m.view.perMin}`} />
        )}
        {main && <Stat label={S.target} value={`${main.watt} W`} sub={`${main.spm}${m.view.perMin} · ${fmtPace(main.watt)} /500 m`} />}
      </div>
      {best && <p className="st-best" id="plan-best"><i aria-hidden />{S.best(fmtTime(best.secs), fmt.dist(best.dist))}</p>}
    </>
  );
}

function TestInfo({ plan }: { plan: Plan }) {
  const { m } = useI18n();
  const S = m.start;
  const { start, inc } = plan.test!;
  const t = tests();
  return (
    <div id="plan-text">
      <div className="st-stats">
        <Stat label={S.test.start} value={`${start} W`} />
        <Stat label={S.test.step} value={`+${inc} W`} />
        <Stat label={S.test.length} value={S.test.lengthValue} />
      </div>
      <p className="st-text">{S.test.how}</p>
      <p className="st-warn" role="note">{S.test.safety(settings.ref)}</p>
      {t.length > 0 && (<><h3 className="st-sub">{m.setup.fitnessHistory}</h3><TestTrend tests={t} /></>)}
    </div>
  );
}
