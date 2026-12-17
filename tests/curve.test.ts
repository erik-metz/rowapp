import { describe, expect, it } from "vitest";
import { analyzeCurve, idealAt, lensWindow, seenBySensor, simCurve, targetAt, TARGET_MEAN } from "@/lib/analysis/curve";
import { loadPrototype, plain, rng } from "./prototype";

const proto = loadPrototype();
const curve = (f: (x: number) => number, n = 40, peak = 400) => Array.from({ length: n }, (_, i) => peak * f(i / (n - 1)));

/** A handle force as the sensor reports it (n samples). */
const seen = (f: (x: number) => number, n = 24, peak = 400) => Array.from({ length: n }, (_, i) => peak * seenBySensor(f, i / (n - 1), lensWindow(n)) + 1);

describe("Force-curve analysis – edge cases as in the prototype", () => {
  it("too short, flat or broken curves", () => {
    for (const c of [[], [1, 2, 3], [0, 0, 0, 0, 0], [5, NaN, 3, 4]]) {
      expect(plain(analyzeCurve(c))).toEqual(plain(proto.analyzeCurve(c)));
    }
  });
});

describe("Force-curve analysis – the sensor's view", () => {
  it("the ideal stroke seen through the sensor scores full marks; the textbook curve itself would not be measured", () => {
    const a = analyzeCurve(seen(idealAt))!;
    expect(a.score).toBeGreaterThanOrEqual(97);
    expect(a.issues).toEqual([]);
  });
  it("target curve: slow rise, peak after the middle, high end (force falls below the water resistance)", () => {
    expect(targetAt(0)).toBeLessThan(0.05);
    expect(targetAt(0.2)).toBeLessThan(0.4);
    expect(targetAt(1)).toBeGreaterThan(0.4);
    expect(TARGET_MEAN).toBeGreaterThan(0.5);
  });
  it("a measured stroke like the WP1000's (2026-12-17) scores about 70–80 instead of about 50", () => {
    const c = [6, 17, 34, 54, 74, 93, 112, 130, 146, 157, 162, 158, 152, 144, 137, 129, 119, 111, 106, 101, 96, 93, 89, 85];
    const a = analyzeCurve(c)!;
    expect(a.score).toBeGreaterThanOrEqual(70);
    expect(a.issues).not.toContain("startSlow");
  });
  it("faulty strokes still score clearly lower", () => {
    const late = analyzeCurve(seen((x) => Math.sin(Math.PI * Math.pow(x, 1.25))))!;
    const veryEarly = analyzeCurve(seen((x) => Math.sin(Math.PI * Math.pow(x, 0.35))))!;
    expect(late.score).toBeLessThan(70);
    expect(late.issues[0]).toBe("armsEarly");
    expect(veryEarly.score).toBeLessThan(60);
    expect(veryEarly.issues).toContain("earlyDrop");
  });
  it("simulated strokes: clean ones score high on average", () => {
    const r = rng(42), scores: number[] = [];
    for (let i = 0; i < 300; i++) scores.push(analyzeCurve(simCurve(20 + r() * 150, 1.8 + r() * 2, r))!.score);
    const sorted = scores.sort((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length * 0.8)]).toBeGreaterThanOrEqual(85);
  });
});

describe("Force-curve analysis – findings", () => {
  it("late peak with hesitant start → arms too early", () => {
    const a = analyzeCurve(seen((x) => Math.sin(Math.PI * Math.pow(x, 2.2))))!;
    expect(a.issues[0]).toBe("armsEarly");
    expect(a.score).toBeLessThan(50);
  });
  it("dip in the middle", () => {
    const a = analyzeCurve(curve((x) => targetAt(x) * (1 - 0.5 * Math.exp(-Math.pow((x - 0.55) / 0.08, 2))), 60))!;
    expect(a.issues).toContain("dip");
  });
  it("jagged curve", () => {
    const a = analyzeCurve(curve((x) => targetAt(x) * (1 + 0.4 * Math.sin(x * 60)), 40))!;
    expect(a.issues).toContain("jagged");
  });
});
