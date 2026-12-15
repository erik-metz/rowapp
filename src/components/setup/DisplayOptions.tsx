"use client";
/** Options › Display and rhythm: training view (New / Classic, Plan 5), its reading distance, and the metronome. */
import { METRO_MODES, type MetroMode } from "@/lib/audio/metronome";
import { useI18n } from "@/lib/i18n/useI18n";
import { settings, type Settings } from "@/lib/training/settings";
import { metro } from "@/lib/session";
import { TRAINING_VIEWS, trainingViewOf, VIEW_DISTANCES } from "@/lib/ui/viewStyle";
import { IconScreen } from "./icons";
import { Field, OptionGroup, Segmented } from "./ui";

export default function DisplayOptions({ update }: { update: (patch: Partial<Settings>) => void }) {
  const { m } = useI18n();
  const V = m.view, S = m.start;
  const view = trainingViewOf(settings);

  const onMetro = async (mode: MetroMode) => {
    update({ metro: mode });
    // short preview: 3 beats at 24 strokes/min
    await metro.init(mode);
    if (metro.ctx && mode !== "off") {
      const t0 = metro.ctx.currentTime + 0.2, per = 2.5;
      for (let i = 0; i < 3; i++) { metro.play("stroke", t0 + i * per); if (mode !== "stroke") metro.play("and", t0 + i * per + per * 0.62); }
    }
  };

  const summary = [V.views[view], view === "new" ? V.distances[settings.viewDistance ?? "normal"] : "", `${S.labels.metronome}: ${m.metro.modes[settings.metro]}`]
    .filter(Boolean).join(" · ");

  return (
    <OptionGroup id="opt-display" icon={<IconScreen />} title={S.groups.display} summary={summary}>
      <div className="st-grid2">
        <Field label={V.label} hint={view === "new" ? V.note : undefined}>
          <Segmented id="view-sel" label={V.label} value={view}
            options={TRAINING_VIEWS.map((v) => ({ value: v, label: V.views[v] }))} onChange={(v) => update({ trainingView: v })} />
        </Field>
        {view === "new" && (
          <Field label={V.distance}>
            <Segmented id="view-distance" label={V.distance} value={settings.viewDistance ?? "normal"}
              options={VIEW_DISTANCES.map((d) => ({ value: d, label: V.distances[d] }))} onChange={(d) => update({ viewDistance: d })} />
          </Field>
        )}
      </div>
      <Field label={S.labels.metronome} hint={m.setup.metronomeTitle}>
        <Segmented id="metro-sel" label={S.labels.metronome} value={settings.metro} wrap
          options={METRO_MODES.map((k) => ({ value: k, label: m.metro.modes[k] }))} onChange={onMetro} />
      </Field>
    </OptionGroup>
  );
}
