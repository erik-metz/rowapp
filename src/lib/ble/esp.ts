/** Web Bluetooth to the rowing machine: the RowApp Sensor (own firmware, impulses only, see ble/rowappSensor.ts)
 *  or the ESP Rowing Monitor (Cycling Power 0x1818, FTMS rower, extended services; as in prototype/app.js). */
import { conn } from './conn';
import { dataIn, dev } from './device';
import { sensor, SENSOR_UUID } from './rowappSensor';
import { setCurveModel } from '../analysis/curve';

export const UUID = {
  cps: 0x1818, cpm: 0x2a63, ftms: 0x1826, rower: 0x2ad1, csc: 0x1816,
  ext: 'a72a5762-803b-421d-a759-f0314153da97',
  extMetrics: '808a0d51-efae-4f0c-b2e0-48bc180d65c3',
  forces: '3d9c2760-cf91-41ee-87e9-fd99d5f129a4',
};

/* Minimal types for Web Bluetooth (not part of lib.dom). */
interface BleChar extends EventTarget { value: DataView; startNotifications(): Promise<BleChar> }
interface BleService { getCharacteristic(u: number | string): Promise<BleChar> }
interface BleServer { getPrimaryService(u: number | string): Promise<BleService> }
interface BleDevice extends EventTarget { name?: string; gatt: { connect(): Promise<BleServer> } }
interface BleNavigator { bluetooth?: { requestDevice(o: unknown): Promise<BleDevice> } }

/** `forceCurve`: the extended force-curve characteristic is subscribed (ESP Rowing Monitor; FTMS-only rowers lack it). */
export const ble: { device: BleDevice | null; forceBuf: number[]; wanted: boolean; forceCurve: boolean } = { device: null, forceBuf: [], wanted: false, forceCurve: false };

/** Hooks: force curve fully received, connection lost (banner in the workout). */
export const bleHooks: { onForces: (f: number[]) => void; onLost: () => void } = { onForces: () => {}, onLost: () => {} };

export function parseCps(dv: DataView) {
  const flags = dv.getUint16(0, true);
  const power = dv.getInt16(2, true);
  let o = 4, distance: number | null = null, strokes: number | null = null;
  if (flags & 0x01) o += 1;
  if (flags & 0x04) o += 2;
  if (flags & 0x10) { distance = dv.getUint32(o, true) / 100; o += 6; }
  if (flags & 0x20) { strokes = dv.getUint16(o, true); o += 4; }
  dataIn({ power, distance, strokes });
}
export function parseFtmsRower(dv: DataView) {
  const f = dv.getUint16(0, true);
  let o = 2; const d: { strokes?: number; distance?: number; power?: number } = {};
  if (!(f & 0x01)) { o += 1; d.strokes = dv.getUint16(o, true); o += 2; }
  if (f & 0x02) o += 1;
  if (f & 0x04) { d.distance = dv.getUint16(o, true) + (dv.getUint8(o + 2) << 16); o += 3; }
  if (f & 0x08) o += 2;
  if (f & 0x10) o += 2;
  if (f & 0x20) { d.power = dv.getInt16(o, true); o += 2; }
  dataIn(d);
}
export function parseExt(dv: DataView) {
  dataIn({ power: dv.getInt16(0, true), drive: dv.getUint16(2, true) / 4096, recovery: dv.getUint16(4, true) / 4096 });
}
export function parseForces(dv: DataView) {
  const total = dv.getUint8(0), idx = dv.getUint8(1);
  if (idx === 1) ble.forceBuf = [];
  for (let o = 2; o + 4 <= dv.byteLength; o += 4) ble.forceBuf.push(dv.getFloat32(o, true));
  if (idx === total) { bleHooks.onForces(ble.forceBuf.slice()); ble.forceBuf = []; }
}

/** Ask for the device and connect. `noBluetooth` is the (translated) message for browsers without Web Bluetooth. */
export async function bleConnect(noBluetooth: string) {
  const nav = navigator as Navigator & BleNavigator;
  if (!nav.bluetooth) {
    alert(noBluetooth);
    return;
  }
  conn.set('searching');
  try {
    ble.device = await nav.bluetooth.requestDevice({
      filters: [{ namePrefix: 'ESP Rowing' }, { namePrefix: 'RowApp' }],
      optionalServices: [UUID.cps, UUID.ftms, UUID.csc, UUID.ext, SENSOR_UUID.service],
    });
  } catch { conn.set('idle'); return; }
  ble.wanted = true;
  ble.device.addEventListener('gattserverdisconnected', onBleDisconnect);
  await bleSetup();
}

const listen = (ch: BleChar, fn: (dv: DataView) => void) =>
  ch.addEventListener('characteristicvaluechanged', (e) => fn((e.target as unknown as BleChar).value));

async function bleSetup() {
  try {
    conn.set('connecting');
    ble.forceCurve = false;
    const server = await ble.device!.gatt.connect();
    let base = false;
    // RowApp Sensor: impulses only, the physics runs in the browser
    try {
      const ch = await (await server.getPrimaryService(SENSOR_UUID.service)).getCharacteristic(SENSOR_UUID.impulses);
      sensor.start();
      listen(ch, (dv) => sensor.packet(dv));
      await ch.startNotifications();
      ble.forceCurve = true;
      dev.source = 'ble'; dev.connected = true;
      conn.set('connected', true, ble.device!.name || undefined);
      return;
    } catch { /* not a RowApp Sensor: ESP Rowing Monitor */ }
    setCurveModel('esp');
    try {
      const ch = await (await server.getPrimaryService(UUID.cps)).getCharacteristic(UUID.cpm);
      listen(ch, parseCps);
      await ch.startNotifications(); base = true;
    } catch { /* maybe FTMS */ }
    if (!base) {
      try {
        const ch = await (await server.getPrimaryService(UUID.ftms)).getCharacteristic(UUID.rower);
        listen(ch, parseFtmsRower);
        await ch.startNotifications(); base = true;
      } catch { /* go on */ }
    }
    try {
      const svc = await server.getPrimaryService(UUID.ext);
      const em = await svc.getCharacteristic(UUID.extMetrics);
      listen(em, parseExt);
      await em.startNotifications();
      const fc = await svc.getCharacteristic(UUID.forces);
      listen(fc, parseForces);
      await fc.startNotifications();
      ble.forceCurve = true;
    } catch (e) { console.warn('Extended data not available', e); }
    if (!base) throw new Error('No rowing data found');
    dev.source = 'ble'; dev.connected = true;
    conn.set('connected', true, ble.device!.name || undefined);
  } catch (e) {
    console.error(e);
    conn.set('failed');
  }
}

async function onBleDisconnect() {
  dev.connected = false;
  conn.set('lost');
  bleHooks.onLost();
  for (let i = 0; i < 10 && ble.wanted && !dev.connected; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    try { await bleSetup(); } catch { /* next attempt */ }
  }
}
