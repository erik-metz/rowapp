import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { calibratedProfile, consoleInertia, evaluateRound, spinDownRatio } from "@/lib/rower/calibration";
import { WP1000 } from "@/lib/rower/engine";
import { migrateSettings } from "@/lib/training/settings";

/** Spin-down impulses: 1/ω = 1/ω0 + c·t, six impulses per revolution. */
function coast(c: number, w0 = 25, end = 0.9e6) {
  const step = (2 * Math.PI) / 6, out: number[] = [];
  let t = 0;
  for (;;) {
    const w = 1 / (1 / w0 + c * t), dt = step / w;
    if (dt * 1e6 > end) break;
    out.push(Math.round(dt * 1e6)); t += dt;
  }
  return out;
}

describe("calibration round", () => {
  it("measures the water drag from the spin-down", () => {
    const end = [40000, 38000, 36500, 36000]; // end of the drive: intervals still shrink
    const r = spinDownRatio([...end, ...coast(0.0175)])!;
    expect(r.ratio).toBeCloseTo(0.0175, 3);
    expect(r.r2).toBeGreaterThan(0.99);
  });

  it("a full stop of the WP1000 (recording): only the part where the water brakes counts", () => {
    const d = readFileSync("firmware/wp1000-100-strokes.txt", "utf8").split("\n").map(Number).filter((x) => x > 0);
    const r = spinDownRatio(d.slice(5200))!; // last strokes, then let go until the flywheel stands still
    expect(r.ratio).toBeGreaterThan(0.014);
    expect(r.ratio).toBeLessThan(0.018);
    expect(r.r2).toBeGreaterThan(0.95);
  });

  it("leaves out an extra stroke before letting go", () => {
    const stroke = [...coast(0.0175).slice(0, 20), 90000, 70000, 50000, 40000, 36000];
    expect(spinDownRatio([...stroke, ...coast(0.0175)])!.ratio).toBeCloseTo(0.0175, 3);
  });

  it("refuses too short or implausible spin-downs", () => {
    expect(spinDownRatio([50000, 60000, 70000])).toBeNull();
    expect(spinDownRatio(coast(0.2))).toBeNull();
  });

  it("board computer: inertia that matches its distance (distance ∝ I^⅓)", () => {
    expect(consoleInertia(0.72, 182, 140)).toBeCloseTo(0.72 * (140 / 182) ** 3, 6);
    const r = evaluateRound({ strokes: 30, distance: 182, spinDeltas: coast(0.017), inertia: 0.72, consoleStrokes: 30, consoleDistance: 140 });
    expect(r.strokesOk).toBe(true);
    expect(r.matchInertia).toBeCloseTo(0.328, 2);
    expect(r.powerFactor).toBeCloseTo(0.455, 2);
    expect(r.spin!.ratio).toBeCloseTo(0.017, 3);
    expect(evaluateRound({ strokes: 30, distance: 182, spinDeltas: [], inertia: 0.72, consoleStrokes: 27, consoleDistance: null }))
      .toMatchObject({ strokesOk: false, matchInertia: null, spin: null });
  });

  it("the profile follows the calibration", () => {
    expect(calibratedProfile(undefined)).toMatchObject({ inertia: WP1000.inertia, drag: WP1000.drag });
    const p = calibratedProfile({ inertia: 0.5, dragRatio: 0.02, at: "" });
    expect(p.inertia).toBe(0.5);
    expect(p.drag).toBeCloseTo(0.01, 6);
    expect(p.dragRange[1]).toBeCloseTo(0.03, 6);
  });

  it("settings keep only plausible calibration values", () => {
    const s = migrateSettings({ calibration: { inertia: 99, dragRatio: 0.017, at: "2026-12-17" } } as never);
    expect(s.calibration).toEqual({ at: "2026-12-17", dragRatio: 0.017 });
  });
});
