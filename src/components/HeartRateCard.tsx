"use client";
/** Start page card: connect a heart-rate strap (independent of the rower), live bpm, maximum heart rate for the zones. */
import { useEffect, useReducer, useSyncExternalStore } from "react";
import { currentHr, hrConn, hrConnect } from "@/lib/ble/heartRate";
import type { ConnStatus } from "@/lib/ble/conn";
import type { Messages } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { hrZone, maxHrFrom, validBirthYear, validMaxHr } from "@/lib/training/heartRate";
import { saveSettings, settings } from "@/lib/training/settings";

const statusText = (s: ConnStatus, m: Messages) =>
  s.state === "connected" ? m.conn.connected(s.name || m.heartRate.device) : m.conn[s.state as Exclude<ConnStatus["state"], "connected">];

/** Set or (with an empty field) clear a heart-rate setting. */
function saveHrSetting(k: "hrMax" | "birthYear", v: number | undefined) {
  if (v === undefined) delete settings[k]; else settings[k] = v;
  saveSettings();
}

export default function HeartRateCard() {
  const { m } = useI18n();
  const H = m.heartRate;
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const status = useSyncExternalStore(hrConn.subscribe, hrConn.get, hrConn.get);

  // live value while a strap (or the simulation) is connected: re-render once a second
  useEffect(() => {
    if (!status.ok) return;
    const id = setInterval(bump, 1000);
    return () => clearInterval(id);
  }, [status.ok]);
  const bpm = status.ok ? currentHr() : null;

  const setField = (k: "hrMax" | "birthYear", v: number | undefined) => { saveHrSetting(k, v); bump(); };
  const commitMax = (raw: string) => {
    const v = Math.round(+raw);
    if (raw.trim() === "") setField("hrMax", undefined); else if (validMaxHr(v)) setField("hrMax", v);
  };
  const commitYear = (raw: string) => {
    const v = Math.round(+raw);
    if (raw.trim() === "") setField("birthYear", undefined); else if (validBirthYear(v)) setField("birthYear", v);
  };
  const onEnter = (f: (v: string) => void) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") f(e.currentTarget.value);
  };

  const max = maxHrFrom(settings);
  const zone = bpm != null && max ? hrZone(bpm, max.value) : 0;

  return (
    <div className="card" id="hr-card">
      <h2>{H.title}</h2>
      <div className="row">
        <button id="hr-connect-btn" onClick={() => hrConnect(m.conn.noBluetooth)}>{H.connect}</button>
        <span id="hr-status" className={status.ok ? "ok" : "muted"}>{statusText(status, m)}</span>
        {bpm != null && (
          <b id="hr-live">
            {bpm} {H.bpm}
            {zone > 0 && <span className={`hr-zone hz${zone}`} title={H.zones[zone - 1]}>{H.zone(zone)} · {H.zones[zone - 1]}</span>}
          </b>
        )}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <label htmlFor="hr-max">{H.maxHr}</label>
        <input id="hr-max" className="num" type="number" min={120} max={230} step={1}
          key={`max|${settings.hrMax ?? ""}`} defaultValue={settings.hrMax ?? ""} placeholder={max?.source === "estimated" ? String(max.value) : ""}
          onBlur={(e) => commitMax(e.currentTarget.value)} onKeyDown={onEnter(commitMax)} />
        <label htmlFor="hr-birth">{H.birthYear}</label>
        <input id="hr-birth" className="num" type="number" min={1920} max={new Date().getFullYear() - 5} step={1}
          key={`year|${settings.birthYear ?? ""}`} defaultValue={settings.birthYear ?? ""}
          onBlur={(e) => commitYear(e.currentTarget.value)} onKeyDown={onEnter(commitYear)} />
        <span id="hr-max-note" className="muted" style={{ fontSize: 14 }}>
          {max ? (max.source === "set" ? H.maxSet(max.value) : H.maxEstimated(max.value)) : H.noMax}
        </span>
      </div>
      <p className="muted" style={{ margin: "12px 0 0", fontSize: 14 }}>{H.tip}</p>
    </div>
  );
}
