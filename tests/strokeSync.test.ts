import { describe, expect, it } from "vitest";
import { followPhase, REPORT_LATENCY, strokePhase, strokeTiming } from "@/lib/ui/strokeSync";
import { strokePose } from "@/lib/ui/pacer";

describe("animation in step with the rower", () => {
  it("the stroke report marks the finish; the recovery and the next drive follow the measured times", () => {
    const drive = 1, cycle = 3; // 20 strokes/min, drive 1 s
    expect(strokePhase(-REPORT_LATENCY, drive, cycle)).toBeCloseTo(1 / 3);
    // 2 s later the recovery is over: catch
    expect(strokePhase(2 - REPORT_LATENCY, drive, cycle)).toBeCloseTo(0);
    // half a second into the next drive
    expect(strokePhase(2.5 - REPORT_LATENCY, drive, cycle)).toBeCloseTo(0.5 / 3);
    // the pose at the report is the finish: drive just over, recovery starts
    expect(strokePose(strokePhase(0, drive, cycle), drive / cycle).drive).toBe(false);
  });
  it("falls back to the stroke rate when the machine sends no drive/recovery times", () => {
    expect(strokeTiming(0, 0, 30)).toEqual({ drive: 2 / 3, cycle: 2 });
    const t = strokeTiming(0.8, 1.6, 25);
    expect(t.drive).toBe(0.8);
    expect(t.cycle).toBeCloseTo(2.4);
  });
  it("catches up smoothly (no jump) and the shorter way round", () => {
    let phi = 0.9;
    const target = 0.1, dt = 1 / 60, cycle = 3;
    const first = followPhase(phi, target, dt, cycle);
    expect(first).toBeGreaterThan(0.9); // forwards over the catch, not 0.8 back
    for (let i = 0; i < 60; i++) phi = followPhase(phi, (target + (i * dt) / cycle) % 1, dt, cycle);
    const want = (target + (60 * dt) / cycle) % 1;
    expect(Math.abs(phi - want)).toBeLessThan(0.02);
  });
  it("in step, it simply moves with the rhythm", () => {
    const cycle = 2.4, dt = 0.02;
    expect(followPhase(0.4, 0.4, dt, cycle)).toBeCloseTo(0.4 + dt / cycle);
  });
});
