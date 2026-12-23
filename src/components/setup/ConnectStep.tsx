"use client";
/** Step 1: the rowing machine and the optional heart-rate strap, as two device tiles. The simulation is started
 *  from the start bar at the bottom. */
import Link from "next/link";
import { useEffect, useReducer, useSyncExternalStore } from "react";
import { bleConnect } from "@/lib/ble/esp";
import { sensor } from "@/lib/ble/rowappSensor";
import { appState } from "@/lib/session";
import { conn, type ConnStatus } from "@/lib/ble/conn";
import { currentHr, hrConn, hrConnect } from "@/lib/ble/heartRate";
import type { Messages } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { hrZone, maxHrFrom } from "@/lib/training/heartRate";
import { settings } from "@/lib/training/settings";
import { IconHeart, IconRower } from "./icons";
import { Step, WithInfo } from "./ui";

const statusText = (s: ConnStatus, m: Messages, device: string) =>
  s.state === "connected" ? m.conn.connected(s.name || device) : m.conn[s.state as Exclude<ConnStatus["state"], "connected">];

/** Status chip: green = connected (or simulated), orange = failed or lost, neutral otherwise. */
function Status({ s, text, id }: { s: ConnStatus; text: string; id: string }) {
  const tone = s.ok ? "ok" : s.state === "failed" || s.state === "lost" ? "off" : undefined;
  return <span id={id} className="st-status" data-tone={tone} role="status"><i aria-hidden />{text}</span>;
}

export default function ConnectStep({ n }: { n: number }) {
  const { m } = useI18n();
  return (
    <Step n={n} title={m.start.steps.connect} id="step-connect">
      <div className="st-devices">
        <RowerTile />
        <HeartRateTile />
      </div>
      <button id="selftest-btn" className="st-selftest" type="button" onClick={() => appState.set({ view: "selftest" })}>{m.selfTest.button}</button>
    </Step>
  );
}

function RowerTile() {
  const { m } = useI18n();
  const status = useSyncExternalStore(conn.subscribe, conn.get, conn.get);
  return (
    <div className={"st-device card" + (status.ok ? " ok" : "")} id="rower-tile">
      <WithInfo
        head={<h3><span className="st-device-icon" aria-hidden><IconRower /></span>{m.setup.machine}</h3>}
        info={m.setup.tip}
      />
      <Status s={status} id="conn-status" text={statusText(status, m, m.conn.device)} />
      <div className="st-device-actions">
        <button id="connect-btn" type="button" className="primary" onClick={() => bleConnect(m.conn.noBluetooth)}>{m.start.connect}</button>
        {status.ok && sensor.active && <button id="calibrate-btn" type="button" onClick={() => appState.set({ view: "calibrate" })}>{m.calibration.button}</button>}
      </div>
      {!status.ok && <p className="st-link"><Link id="build-link" href="/build">{m.build.link} →</Link></p>}
    </div>
  );
}

/** The strap is independent of the rower; maximum heart rate and birth year are under Options. */
function HeartRateTile() {
  const { m } = useI18n();
  const H = m.heartRate;
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const status = useSyncExternalStore(hrConn.subscribe, hrConn.get, hrConn.get);

  // live value while a strap (or the simulation) is connected: re-render once a second
  useEffect(() => {
    if (!status.ok) return;
    const id = setInterval(bump, 1000);
    return () => clearInterval(id);
  }, [status.ok]);
  const bpm = status.ok ? currentHr() : null;
  const max = maxHrFrom(settings);
  const zone = bpm != null && max ? hrZone(bpm, max.value, max.rest) : 0;

  return (
    <div className={"st-device card" + (status.ok ? " ok" : "")} id="hr-card">
      <WithInfo
        head={<h3><span className="st-device-icon" aria-hidden><IconHeart /></span>{H.title} <small className="muted">{m.start.optional}</small></h3>}
        info={H.tip}
      />
      <div className="st-device-status">
        <Status s={status} id="hr-status" text={statusText(status, m, H.device)} />
        {bpm != null && (
          <b id="hr-live">
            {bpm} {H.bpm}
            {zone > 0 && <span className={`hr-zone hz${zone}`} title={H.zones[zone - 1]}>{H.zone(zone)} · {H.zones[zone - 1]}</span>}
          </b>
        )}
      </div>
      <div className="st-device-actions">
        <button id="hr-connect-btn" type="button" className="primary" onClick={() => hrConnect(m.conn.noBluetooth)}>{m.start.connect}</button>
      </div>
    </div>
  );
}
