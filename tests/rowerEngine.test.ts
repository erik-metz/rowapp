import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { parseImpulses, RowerEngine, WP1000, type StrokeData } from "@/lib/rower/engine";

const deltas = readFileSync("firmware/wp1000-100-strokes.txt", "utf8").split("\n").map(Number).filter((x) => x > 0);

function run(profile = WP1000) {
  const strokes: StrokeData[] = [];
  let live = 0;
  const e = new RowerEngine(profile, { onStroke: (s) => strokes.push(s), onLiveForce: () => live++ });
  deltas.forEach((d) => e.push(d));
  return { e, strokes, live };
}

describe("rower engine on the recording of 100 strokes (WP1000)", () => {
  it("finds the strokes", () => {
    const { strokes } = run();
    // "100 strokes" is approximate: the recording holds 103 regular cycles (2.2–4.5 s each, one pause)
    expect(strokes.length).toBeGreaterThanOrEqual(98);
    expect(strokes.length).toBeLessThanOrEqual(106);
    const cycles = strokes.slice(1).map((s) => s.drive + s.recovery);
    expect(Math.min(...cycles)).toBeGreaterThan(1.5);
  });

  it("drive, recovery and drag are plausible", () => {
    const { strokes, e } = run();
    const mid = strokes.slice(5, -5);
    const avg = (f: (s: StrokeData) => number) => mid.reduce((a, s) => a + f(s), 0) / mid.length;
    expect(avg((s) => s.drive)).toBeGreaterThan(0.4);
    expect(avg((s) => s.drive)).toBeLessThan(1.2);
    expect(avg((s) => s.recovery)).toBeGreaterThan(0.8);
    expect(e.drag / WP1000.inertia).toBeGreaterThan(0.012);
    expect(e.drag / WP1000.inertia).toBeLessThan(0.025);
  });

  it("matches the old calibration: 100 strokes ≈ 700 m with inertia 0.328", () => {
    const { e } = run({ ...WP1000, inertia: 0.328, drag: 0.328 * 0.0183, dragRange: [0.328 * 0.006, 0.328 * 0.06] });
    expect(e.totalDistance).toBeGreaterThan(600);
    expect(e.totalDistance).toBeLessThan(800);
  });

  it("power scales with the inertia, distance with its cube root", () => {
    const a = run({ ...WP1000, inertia: 0.328, drag: 0.328 * 0.0183, dragRange: [0.328 * 0.006, 0.328 * 0.06] });
    const b = run();
    const pa = a.strokes.slice(5, 50).reduce((s, x) => s + x.power, 0), pb = b.strokes.slice(5, 50).reduce((s, x) => s + x.power, 0);
    expect(pb / pa).toBeCloseTo(0.72 / 0.328, 0);
    expect(b.e.totalDistance / a.e.totalDistance).toBeCloseTo(Math.cbrt(0.72 / 0.328), 1);
  });

  it("the force curve grows during the drive and has the shape of a stroke", () => {
    const { strokes, live } = run();
    expect(live).toBeGreaterThan(strokes.length * 5);
    const f = strokes[20].forces;
    expect(f.length).toBeGreaterThan(5);
    const peak = f.indexOf(Math.max(...f)) / (f.length - 1);
    expect(peak).toBeGreaterThan(0.15);
    expect(peak).toBeLessThan(0.85);
  });

  it("a long pause restarts the stroke detection", () => {
    const strokes: StrokeData[] = [];
    const e = new RowerEngine(WP1000, { onStroke: (s) => strokes.push(s) });
    deltas.slice(0, 600).forEach((d) => e.push(d));
    const n = strokes.length;
    e.push(10_000_000);
    deltas.slice(0, 600).forEach((d) => e.push(d));
    expect(strokes.length - n).toBeGreaterThanOrEqual(n - 2);
  });
});

describe("RowApp Sensor packets", () => {
  it("parses the index and the intervals", () => {
    const b = new DataView(new ArrayBuffer(12));
    b.setUint32(0, 42, true); b.setUint32(4, 81000, true); b.setUint32(8, 79500, true);
    expect(parseImpulses(b)).toEqual({ index: 42, deltas: [81000, 79500] });
  });
});

describe("RowApp Sensor in the app", () => {
  it("turns packets into strokes, distance and force curves; lost packets restart the detection", async () => {
    const { sensor, sensorHooks } = await import("@/lib/ble/rowappSensor");
    const { dev } = await import("@/lib/ble/device");
    const curves: number[][] = [];
    let live = 0;
    sensorHooks.onForces = (f) => curves.push(f);
    sensorHooks.onLiveForce = () => live++;
    sensor.engine = null;
    sensor.start();
    const startStrokes = dev.strokes!;
    const send = (index: number, ds: number[]) => {
      const b = new DataView(new ArrayBuffer(4 + 4 * ds.length));
      b.setUint32(0, index, true);
      ds.forEach((d, i) => b.setUint32(4 + 4 * i, d, true));
      sensor.packet(b);
    };
    let i = 0;
    for (; i < 1200; i += 4) send(i, deltas.slice(i, i + 4));
    expect(dev.strokes! - startStrokes).toBeGreaterThan(15);
    expect(curves.length).toBe(dev.strokes! - startStrokes);
    expect(live).toBeGreaterThan(curves.length * 5);
    expect(dev.distance).toBeGreaterThan(100);
    const n = curves.length;
    send(i + 400, deltas.slice(i, i + 4)); // packets lost
    expect(curves.length).toBe(n);
  });
});
