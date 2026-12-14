import { fmtTime } from "@/lib/format";
import type { Plan } from "@/lib/training/plan";
import { segLabel } from "@/lib/training/labels";
import { useI18n } from "@/lib/i18n/useI18n";

/** Colour bar of the segments (preview on the start page and timeline during the workout). */
export default function PlanTimeline({ plan, id }: { plan: Plan; id: string }) {
  const { m } = useI18n();
  return (
    <div id={id}>
      {plan.segs.map((s, i) => (
        <div
          key={i}
          className="tl-seg"
          title={`${segLabel(s, m)}: ${fmtTime(s.dur)} · ${s.watt} W · ${s.spm}/min`}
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
