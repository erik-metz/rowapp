"use client";
/** Sticky bar at the bottom: a short summary of the chosen workout and the Start button. Start stays disabled
 *  until a rowing machine or the simulation is connected, and the bar says why. */
import { useSyncExternalStore } from "react";
import { conn } from "@/lib/ble/conn";
import { hrSim } from "@/lib/ble/heartRate";
import { fmtTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/useI18n";
import { makePlan } from "@/lib/training/plan";
import { planLabel } from "@/lib/training/labels";
import { opponentLevel, settings } from "@/lib/training/settings";
import { dev, game, sim } from "@/lib/session";

export default function StartBar() {
  const { m, fmt } = useI18n();
  const S = m.start;
  // re-render on connection changes (dev.connected follows the rower and the simulation)
  useSyncExternalStore(conn.subscribe, conn.get, conn.get);
  const ready = dev.connected;
  const plan = makePlan(settings.mode, settings.amount, settings.intensity, settings.ref);
  const label = planLabel(settings.mode, settings.amount, settings.intensity, m, fmt);
  const summary = settings.mode === "test" ? label : `${label} · ${fmtTime(plan.total)}`;

  return (
    <div className="st-startbar" id="start-row">
      <div className="st-startbar-in">
        <div className="st-startbar-text">
          <b id="start-summary">{summary}</b>
          {!ready && <span id="start-why" className="st-why">{S.needDevice}</span>}
        </div>
        {!ready && <button type="button" className="st-quick-sim" title={m.setup.simulate} onClick={() => { sim.start(); hrSim.start(); }}>{S.simulate}</button>}
        <button id="start-btn" className="primary" disabled={!ready} aria-describedby={ready ? undefined : "start-why"}
          onClick={() => game.start({ ...settings, opponent: opponentLevel(settings) })}>{dev.source === "sim" ? m.setup.startSim : m.setup.start}</button>
      </div>
    </div>
  );
}
