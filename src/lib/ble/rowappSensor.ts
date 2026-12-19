/** RowApp Sensor (firmware/rowapp-sensor): the ESP32 only sends the time between sensor impulses; the rowing
 *  physics runs here (rower/engine.ts). Strokes, watts and distance go into the device state like the ESP Rowing
 *  Monitor's data; the force curve of the drive is passed on after every impulse, so it can be drawn live. */
import { parseImpulses, RowerEngine, WP1000, type RowerProfile } from '../rower/engine';
import { dataIn } from './device';
import { setCurveModel } from '../analysis/curve';

export const SENSOR_UUID = {
  service: '8c7d0001-5a1e-4d2b-9c6a-2f0e5b3a7d10',
  impulses: '8c7d0002-5a1e-4d2b-9c6a-2f0e5b3a7d10',
};

/** Hooks: the finished force curve of a stroke, and the growing curve during the drive. */
export const sensorHooks: { onForces: (f: number[]) => void; onLiveForce: (f: number[]) => void; onImpulses: (deltas: number[]) => void; profile: () => RowerProfile } = {
  onForces: () => {}, onLiveForce: () => {}, onImpulses: () => {},
  /** machine profile with the user's calibration (set by session.ts) */
  profile: () => WP1000,
};

export const sensor = {
  engine: null as RowerEngine | null,
  /** index of the next impulse expected (a jump = lost packets) */
  next: -1,
  /** start fresh for a new connection */
  start(profile: RowerProfile = sensorHooks.profile()) {
    this.next = -1;
    setCurveModel('sensor'); // its force curves start at the water resistance (analysis/curve.ts)
    // distance and strokes continue across reconnects (the workout compares with its start values)
    const prev = this.engine;
    this.engine = new RowerEngine(profile, {
      onStroke: (s) => {
        dataIn({ power: s.power, drive: s.drive, recovery: s.recovery });
        sensorHooks.onForces(s.forces);
        dataIn({ strokes: s.strokes % 65536, distance: s.distance });
      },
      onLiveForce: (f) => sensorHooks.onLiveForce(f),
    }, prev ? { distance: prev.totalDistance, strokes: prev.strokeCount } : undefined);
    dataIn({ strokes: this.engine.strokeCount % 65536, distance: this.engine.totalDistance });
  },
  /** connected to a RowApp Sensor? (calibration is only possible then) */
  get active() { return !!this.engine; },
  /** One notification: feed the impulses, then report the distance once. */
  packet(dv: DataView) {
    const e = this.engine;
    if (!e) return;
    const { index, deltas } = parseImpulses(dv);
    if (this.next >= 0 && index !== this.next) e.restart();
    this.next = index + deltas.length;
    deltas.forEach((d) => e.push(d));
    sensorHooks.onImpulses(deltas);
    dataIn({ distance: e.totalDistance });
  },
};
