"use client";
/** Start-page setting "Training view: Classic / New (beta)" and, for the new view, the reading distance (Plan 5). */
import { useI18n } from "@/lib/i18n/useI18n";
import { settings, type Settings } from "@/lib/training/settings";
import { TRAINING_VIEWS, VIEW_DISTANCES, type TrainingView, type ViewDistance } from "@/lib/ui/viewStyle";

export default function TrainingViewPicker({ update }: { update: (patch: Partial<Settings>) => void }) {
  const { m } = useI18n();
  const V = m.view;
  const view = settings.trainingView ?? "classic";
  return (
    <div className="row" style={{ marginTop: 10 }}>
      <label htmlFor="view-sel">{V.label}</label>
      <select id="view-sel" className="num" style={{ width: "auto" }} value={view} onChange={(e) => update({ trainingView: e.target.value as TrainingView })}>
        {TRAINING_VIEWS.map((v) => <option key={v} value={v}>{V.views[v]}</option>)}
      </select>
      {view === "new" && (
        <>
          <label htmlFor="view-distance">{V.distance}</label>
          <select id="view-distance" className="num" style={{ width: "auto" }} value={settings.viewDistance ?? "normal"}
            onChange={(e) => update({ viewDistance: e.target.value as ViewDistance })}>
            {VIEW_DISTANCES.map((d) => <option key={d} value={d}>{V.distances[d]}</option>)}
          </select>
          <span className="muted" style={{ fontSize: 13 }}>{V.note}</span>
        </>
      )}
    </div>
  );
}
