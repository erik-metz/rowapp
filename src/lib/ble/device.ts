/** Device state (live data from the rowing machine or the simulation). Behaviour unchanged from prototype/app.js. */
import { now } from '../format';

export interface DeviceState {
  source: 'ble' | 'sim' | null;
  connected: boolean;
  /** m, cumulative since the ESP started */
  distance: number;
  lastDistAt: number;
  strokes: number | null;
  /** W, last stroke */
  power: number;
  spm: number;
  drive: number;
  recovery: number;
  lastActivity: number;
  lastStrokeAt: number;
  strokeTimes: number[];
}

export interface DataIn {
  distance?: number | null;
  power?: number | null;
  drive?: number | null;
  recovery?: number | null;
  strokes?: number | null;
}

export const dev: DeviceState = {
  source: null,
  connected: false,
  distance: 0,
  lastDistAt: 0,
  strokes: null,
  power: 0,
  spm: 0,
  drive: 0, recovery: 0,
  lastActivity: 0,
  lastStrokeAt: 0,
  strokeTimes: [],
};

/** Called after every detected stroke (delayed by 350 ms so that power and force curve have arrived too). */
export const deviceHooks: { onStroke: () => void } = { onStroke: () => {} };

export function dataIn(d: DataIn, state: DeviceState = dev, t: number = now()) {
  if (d.distance != null) {
    if (d.distance > state.distance + 0.05) state.lastActivity = t;
    state.distance = d.distance; state.lastDistAt = t;
  }
  if (d.power != null) state.power = Math.max(0, d.power);
  if (d.drive != null && d.recovery != null && d.drive + d.recovery > 0.5) {
    state.drive = d.drive; state.recovery = d.recovery;
    state.spm = 60 / (d.drive + d.recovery);
  }
  if (d.strokes != null) {
    if (state.strokes != null && d.strokes !== state.strokes) {
      const n = (d.strokes - state.strokes + 65536) % 65536;
      if (n > 0 && n < 20) {
        state.lastActivity = t;
        state.strokeTimes.push(t);
        if (state.strokeTimes.length > 6) state.strokeTimes.shift();
        if (!(d.drive != null) && state.strokeTimes.length >= 2) {
          const st = state.strokeTimes, dt = (st[st.length - 1] - st[st.length - 2]) / 1000;
          if (dt > 0.8 && dt < 8) state.spm = 60 / dt;
        }
        state.lastStrokeAt = t;
        // wait briefly until the stroke's power and force curve have arrived too
        setTimeout(() => deviceHooks.onStroke(), 350);
      }
    }
    state.strokes = d.strokes;
  }
}
