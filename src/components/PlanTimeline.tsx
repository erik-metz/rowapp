import { fmtTime } from "@/lib/format";
import type { Plan } from "@/lib/training/plan";

/** Farbbalken der Abschnitte (Vorschau auf der Startseite und Zeitleiste im Training). */
export default function PlanTimeline({ plan, id }: { plan: Plan; id: string }) {
  return (
    <div id={id}>
      {plan.segs.map((s, i) => (
        <div
          key={i}
          className="tl-seg"
          title={`${s.label}: ${fmtTime(s.dur)} · ${s.watt} W · ${s.spm}/min`}
          style={{
            flex: `${s.dur} 0 0`,
            background: `var(--${s.kind === "work" || s.kind === "step" ? "sprint" : s.kind})`,
            opacity: s.kind === "work" ? 0.7 : s.kind === "step" ? 0.35 + 0.65 * Math.min(1, s.n! / 15) : undefined,
          }}
        />
      ))}
    </div>
  );
}
