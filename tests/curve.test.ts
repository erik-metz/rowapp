import { describe, expect, it } from "vitest";
import { analyzeCurve, idealAt, simCurve } from "@/lib/analysis/curve";
import { loadPrototype, plain, rng } from "./prototype";

const proto = loadPrototype();
const curve = (f: (x: number) => number, n = 40, peak = 400) => Array.from({ length: n }, (_, i) => peak * f(i / (n - 1)));

describe("Force-curve analysis – identical to the prototype", () => {
  it("500 simulated curves", () => {
    const r = rng(42);
    for (let i = 0; i < 500; i++) {
      const c = simCurve(20 + r() * 150, 1.8 + r() * 2, r);
      expect(plain(analyzeCurve(c))).toEqual(plain(proto.analyzeCurve(c)));
    }
  });
  it("edge cases", () => {
    for (const c of [[], [1, 2, 3], [0, 0, 0, 0, 0], [0.5, 0.9, 0.2, 0.1], [5, NaN, 3, 4]]) {
      expect(plain(analyzeCurve(c))).toEqual(plain(proto.analyzeCurve(c)));
    }
  });
});

describe("Force-curve analysis – findings", () => {
  it("target curve: full score, no findings", () => {
    const a = analyzeCurve(curve(idealAt))!;
    expect(a.score).toBeGreaterThanOrEqual(97);
    expect(a.issues).toEqual([]);
    expect(a.peakPos).toBeCloseTo(0.4, 1);
  });
  it("late peak with hesitant start → arms too early", () => {
    const a = analyzeCurve(curve((x) => Math.sin(Math.PI * Math.pow(x, 2.2))))!;
    expect(a.issues[0]).toBe("armsEarly");
    expect(a.score).toBeLessThan(80);
  });
  it("early peak that drops after the legs", () => {
    expect(analyzeCurve(curve((x) => Math.sin(Math.PI * Math.pow(x, 0.35))))!.issues).toContain("earlyDrop");
  });
  it("dip in the middle", () => {
    const a = analyzeCurve(curve((x) => idealAt(x) * (1 - 0.5 * Math.exp(-Math.pow((x - 0.55) / 0.08, 2))), 60))!;
    expect(a.issues).toContain("dip");
  });
  it("jagged curve", () => {
    const a = analyzeCurve(curve((x) => idealAt(x) * (1 + 0.4 * Math.sin(x * 60)), 40))!;
    expect(a.issues).toContain("jagged");
  });
});
