/** Second Bluetooth connection: a standard heart-rate strap (GATT Heart Rate service 0x180D, measurement 0x2A37),
 *  plus a simulated heart rate for testing without a strap. Independent of the rower connection. */
import { clamp, now } from '../format';
import { makeConnStore } from './conn';

export const HR_UUID = { service: 0x180d, measurement: 0x2a37 };

/** Extra service of the RowApp companion app (iPhone/Android acting as the heart-rate strap, Plan 11).
 *  `control`: the browser writes JSON commands, e.g. {"cmd":"start"} on the first strokes and {"cmd":"end"} at the end,
 *  so the Apple Watch workout runs exactly as long as the rowing workout, and {"cmd":"ping"} to keep the app awake.
 *  Pings carry the metres so far ("m"), "end" the metres and the average watts ("m", "w"), for Apple Health.
 *  Normal straps don't have it. */
export const COMPANION_UUID = {
  service: 'fbd74837-db3d-4d39-baae-b76bc721e8da',
  control: 'be670192-7469-4d4f-bd20-9e54c4106bde',
  /** read: state of the phone and the watch as JSON (`CompanionStatus`), from build 14 of the iPhone app */
  status: '7c6b0b0e-3b7e-4f4b-9c4c-6c5b5d0e8a21',
};

/** What the companion app says about itself and the watch. */
export interface CompanionStatus {
  /** build of the iPhone app and of the watch app (missing until the watch was heard) */
  build: string;
  watch?: string;
  /** Connect is on */
  on: boolean;
  /** the iPhone app is in the foreground (false: iPhone locked, or another app open) */
  fg: boolean;
  paired: boolean;
  installed: boolean;
  /** heart rate the phone has, 0 without a recent one; `age` in seconds since it was measured */
  bpm: number;
  age?: number;
  /** seconds since the watch was heard */
  seen?: number;
  /** the watch records the workout the browser started */
  rec: boolean;
  /** messages from the watch per channel: mirrored workout session, WatchConnectivity */
  mirror: number;
  wc: number;
}

export interface HrMeasurement {
  /** beats per minute; 0 when the strap reports no value */
  bpm: number;
  /** true/false when the strap reports skin contact, null when it doesn't support contact detection */
  contact: boolean | null;
  /** kJ since the strap's last reset, if present */
  energy: number | null;
  /** RR intervals in ms (time between beats), oldest first */
  rr: number[];
}

/** Parse a Heart Rate Measurement (0x2A37) value. Flags: bit 0 = 16-bit value, bits 1–2 = contact status/supported,
 *  bit 3 = energy expended present, bit 4 = RR intervals present (1/1024 s each). */
export function parseHeartRate(dv: DataView): HrMeasurement {
  const flags = dv.getUint8(0);
  let o = 1;
  let bpm: number;
  if (flags & 0x01) { bpm = dv.getUint16(o, true); o += 2; } else { bpm = dv.getUint8(o); o += 1; }
  const contact = flags & 0x04 ? !!(flags & 0x02) : null;
  let energy: number | null = null;
  if (flags & 0x08) { energy = dv.getUint16(o, true); o += 2; }
  const rr: number[] = [];
  if (flags & 0x10) for (; o + 2 <= dv.byteLength; o += 2) rr.push(Math.round((dv.getUint16(o, true) * 1000) / 1024));
  return { bpm, contact, energy, rr };
}

/** Readings older than this count as "no heart rate" (strap lost contact or out of range). */
export const HR_STALE_MS = 5000;

export interface HrState {
  source: 'ble' | 'sim' | null;
  connected: boolean;
  bpm: number;
  /** ms (performance.now) of the last valid reading */
  at: number;
  /** last RR intervals in ms (up to 60) for later HRV analysis */
  rr: number[];
}

export const hr: HrState = { source: null, connected: false, bpm: 0, at: 0, rr: [] };
export const hrConn = makeConnStore();
/** Hook: the strap connection was lost (banner in the workout). */
export const hrHooks: { onLost: () => void; onValue: (bpm: number, t: number) => void; metres: () => number | null } =
  { onLost: () => {}, onValue: () => {}, /** metres rowed in the running workout, for Apple Health */ metres: () => null };

/** Apply one measurement. Readings without skin contact or with 0 bpm are ignored. */
export function hrIn(m: HrMeasurement, state: HrState = hr, t: number = now()) {
  if (m.contact === false || m.bpm <= 0) return;
  state.bpm = m.bpm; state.at = t;
  if (m.rr.length) { state.rr.push(...m.rr); if (state.rr.length > 60) state.rr.splice(0, state.rr.length - 60); }
}

/** Current heart rate, or null if there is no recent reading. */
export function currentHr(state: HrState = hr, t: number = now()): number | null {
  return state.connected && state.at > 0 && t - state.at < HR_STALE_MS ? Math.round(state.bpm) : null;
}

/* Minimal types for Web Bluetooth (not part of lib.dom). */
interface BleChar extends EventTarget { value: DataView; startNotifications(): Promise<BleChar>; readValue(): Promise<DataView>; writeValue(v: BufferSource): Promise<void> }
interface BleService { getCharacteristic(u: number | string): Promise<BleChar> }
interface BleServer { getPrimaryService(u: number | string): Promise<BleService> }
interface BleDevice extends EventTarget { name?: string; gatt: { connect(): Promise<BleServer>; disconnect?(): void } }
interface BleNavigator { bluetooth?: { requestDevice(o: unknown): Promise<BleDevice> } }

const strap: { device: BleDevice | null; wanted: boolean } = { device: null, wanted: false };

/** Ask for a heart-rate strap and connect. `noBluetooth` is the (translated) message for browsers without Web Bluetooth. */
export async function hrConnect(noBluetooth: string) {
  const nav = navigator as Navigator & BleNavigator;
  if (!nav.bluetooth) {
    alert(noBluetooth);
    return;
  }
  const prev = hrConn.get();
  hrConn.set('searching');
  let device: BleDevice;
  try {
    device = await nav.bluetooth.requestDevice({ filters: [{ services: [HR_UUID.service] }], optionalServices: [COMPANION_UUID.service] });
  } catch {
    hrConn.set(prev.state, prev.ok, prev.name);
    return;
  }
  hrSim.stop();
  hr.bpm = 0; hr.at = 0; hr.rr = [];
  if (strap.device && strap.device !== device) {
    strap.wanted = false;
    strap.device.removeEventListener('gattserverdisconnected', onDisconnect);
    try { strap.device.gatt.disconnect?.(); } catch { /* ignore */ }
  }
  strap.device = device;
  strap.wanted = true;
  device.addEventListener('gattserverdisconnected', onDisconnect);
  await setup();
}

const onMeasurement = (e: Event) => {
  const m = parseHeartRate((e.target as unknown as BleChar).value), t = now();
  link.heardAt = t;
  hrIn(m, hr, t);
  if (m.bpm > 0) hrHooks.onValue(m.bpm, t);
};

/** Health of the running connection: last notification, failed writes in a row, last look at the status. */
const link = { heardAt: 0, failed: 0, checkedAt: 0 };

async function setup() {
  const device = strap.device!;
  stopKeepAlive(); // no pings while the services are being discovered
  try {
    hrConn.set('connecting');
    const server = await device.gatt.connect();
    const ch = await (await server.getPrimaryService(HR_UUID.service)).getCharacteristic(HR_UUID.measurement);
    ch.removeEventListener('characteristicvaluechanged', onMeasurement);
    ch.addEventListener('characteristicvaluechanged', onMeasurement);
    await ch.startNotifications();
    companion.control = null; companion.status = null;
    try {
      const service = await server.getPrimaryService(COMPANION_UUID.service);
      companion.control = await service.getCharacteristic(COMPANION_UUID.control);
      companion.status = await service.getCharacteristic(COMPANION_UUID.status).catch(() => null);
    } catch { /* a normal strap */ }
    link.heardAt = link.checkedAt = now(); link.failed = 0;
    hr.source = 'ble'; hr.connected = true;
    if (companion.control && companion.pendingEnd) void companionCommand('end', false, companion.pendingEnd);
    if (companion.control) startKeepAlive();
    hrConn.set('connected', true, device.name || undefined);
  } catch (e) {
    console.error(e);
    hrConn.set('failed');
  }
}

/** What Apple Health gets with the end of a workout: metres and average watts. */
export interface WorkoutTotals { m?: number; w?: number }

/** Control channel to the RowApp companion app, if the connected "strap" is one.
 *  `pendingEnd`: an "end" that could not be delivered (connection lost at that moment); sent after the reconnect,
 *  so the watch workout never keeps running after the rowing workout. */
const companion: { control: BleChar | null; status: BleChar | null; pendingEnd: WorkoutTotals | null } = { control: null, status: null, pendingEnd: null };

/** The write in flight. Web Bluetooth rejects a second GATT operation while one is running, so writes queue up. */
let writing: Promise<void> | null = null;

function writeCommand(c: BleChar, cmd: 'start' | 'end' | 'ping', test = false, totals: WorkoutTotals = {}): Promise<void> {
  const write = () => c.writeValue(new TextEncoder().encode(JSON.stringify({ cmd, ...(test ? { test } : {}), ...totals })));
  // Without a write in flight this starts synchronously: "end" on `pagehide` has no time to wait.
  const p = writing ? writing.then(write, write) : write();
  writing = p;
  const done = () => { if (writing === p) writing = null; };
  p.then(done, done);
  return p;
}

/** Is the connected "strap" the RowApp companion app? */
export const isCompanion = () => hr.connected && hr.source === 'ble' && !!companion.control;

/** Ask the companion app for its state; null for a normal strap, an older app, or when it does not answer. */
export async function companionStatus(): Promise<CompanionStatus | null> {
  const c = companion.status;
  if (!c || !hr.connected) return null;
  const read = () => c.readValue();
  const p = writing ? writing.then(read, read) : read();
  const settled = p.then(() => {}, () => {});
  writing = settled;
  void settled.then(() => { if (writing === settled) writing = null; });
  try { return JSON.parse(new TextDecoder().decode(await p)) as CompanionStatus; } catch { return null; }
}

/** The connection can look alive while nothing arrives any more (the phone app was restarted, its services were added
 *  again). If the phone has a heart rate that does not get here, or writes keep failing, connect anew. */
const SILENT_MS = 10_000;
async function checkLink() {
  const t = now(), device = strap.device;
  if (link.failed < 3) {
    if (!companion.status || t - link.heardAt < SILENT_MS || t - link.checkedAt < SILENT_MS) return;
    link.checkedAt = t;
    const s = await companionStatus();
    if (!s || s.bpm <= 0 || now() - link.heardAt < SILENT_MS) return;
  }
  link.failed = 0;
  if (device === strap.device) device?.gatt.disconnect?.(); // the reconnect follows in onDisconnect
}

/** How often the companion app is pinged; well below HR_STALE_MS, so one lost ping doesn't blank the heart rate. */
export const KEEPALIVE_MS = 2000;
let keepAlive: ReturnType<typeof setInterval> | null = null;

/** iOS suspends the companion app when the iPhone screen goes dark, and then no heart rate gets through. An incoming
 *  Bluetooth write wakes it (background mode `bluetooth-peripheral`), so keep writing. The app ignores "ping" itself. */
function startKeepAlive() {
  stopKeepAlive();
  keepAlive = setInterval(() => {
    const c = companion.control;
    if (!c || writing) return;
    if (companion.pendingEnd) void companionCommand('end', false, companion.pendingEnd);
    else {
      const m = hrHooks.metres();
      writeCommand(c, 'ping', false, m == null ? {} : { m: Math.round(m) }).then(() => { link.failed = 0; }, () => { link.failed++; }); // the next ping or the reconnect follows
      void checkLink();
    }
  }, KEEPALIVE_MS);
}

function stopKeepAlive() {
  if (keepAlive) clearInterval(keepAlive);
  keepAlive = null;
}

/** Send a command to the companion app (no-op for normal straps). `start`/`end` run the Apple Watch workout; with
 *  `test` the watch behaves the same but saves nothing. */
export async function companionCommand(cmd: 'start' | 'end', test = false, totals: WorkoutTotals = {}) {
  if (cmd === 'start') companion.pendingEnd = null;
  const c = companion.control;
  if (!c || !hr.connected || hr.source !== 'ble') {
    if (cmd === 'end' && hr.source === 'ble' && strap.wanted) companion.pendingEnd = totals;
    return;
  }
  try {
    await writeCommand(c, cmd, test, totals);
    if (cmd === 'end') companion.pendingEnd = null;
  } catch (e) {
    if (cmd === 'end') companion.pendingEnd = totals;
    console.warn('companion command failed', cmd, e);
  }
}

let reconnecting = false;

async function onDisconnect() {
  hr.connected = false;
  companion.control = null; companion.status = null;
  stopKeepAlive();
  hrConn.set('lost');
  hrHooks.onLost();
  if (reconnecting) return;
  reconnecting = true;
  try {
    // keep trying: the phone may be out of reach for a while in the middle of a workout
    for (let i = 0; strap.wanted && !hr.connected; i++) {
      await new Promise((r) => setTimeout(r, i < 10 ? 1500 : 5000));
      if (!strap.wanted || hr.source !== 'ble') return;
      try { await setup(); } catch { /* next attempt */ }
    }
  } finally { reconnecting = false; }
}

/** Rest and simulated maximum heart rate of the simulation (bpm). */
const SIM_REST = 62, SIM_MAX = 186;

/** Simulated heart rate that follows the rowing load (relative to the steady power), with a slower recovery. */
export const hrSim = {
  timer: null as ReturnType<typeof setInterval> | null,
  /** effort relative to the steady power: 0 = not rowing, 1 = steady, ~2 = sprint */
  load: () => 0,
  start(load?: () => number) {
    if (load) this.load = load;
    if (hr.source === 'ble' && hr.connected) return;
    hr.source = 'sim'; hr.connected = true; hr.rr = [];
    if (!hr.bpm) hr.bpm = SIM_REST + 8;
    hr.at = now();
    hrConn.set('sim', true);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.step(), 1000);
  },
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (hr.source === 'sim') { hr.source = null; hr.connected = false; hrConn.set('idle'); }
  },
  /** target heart rate for a load */
  target(load: number) {
    return load <= 0 ? SIM_REST : SIM_REST + (SIM_MAX - SIM_REST) * clamp(0.3 + 0.35 * load, 0, 0.98);
  },
  step() {
    const target = this.target(this.load());
    const k = target > hr.bpm ? 1 / 12 : 1 / 25; // heart rate rises faster than it recovers
    const bpm = hr.bpm + (target - hr.bpm) * k + (Math.random() - 0.5) * 1.5;
    hrIn({ bpm: Math.round(bpm), contact: true, energy: null, rr: [Math.round(60000 / bpm)] });
    hr.bpm = bpm; // keep the fractional value for a smooth curve; readers round it
  },
};
