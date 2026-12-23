/** Plan 5, step 3: readability rules of the new training view, recorded as data, plus its pure helpers. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeZone } from "@/lib/training/zones";
import { makePlan, setMainEnd, makeTestPlan, type SegKind } from "@/lib/training/plan";
import type { TestState } from "@/lib/training/game";
import de from "@/lib/i18n/locales/de";
import { migrateSettings } from "@/lib/training/settings";
import { cssVars, DISTANCE_SCALE, LABEL_PAIRS, LABEL_RATIO, MIN_PX, px, TYPE, viewScale, VIEW_DISTANCES, type TypeRole } from "@/lib/ui/viewStyle";
import { forceFields, gapInfo, gaugeRange, inBand, segmentInfo, StrokeLatch, targetBands, testGoalText, timelineView } from "@/lib/ui/viewModel";
import { gaugeAngle, GAUGE_START, GAUGE_SWEEP } from "@/lib/ui/gauge";
import { raceFrame, BOAT_M, MIN_SPAN } from "@/lib/ui/race";
import { pacerWord } from "@/lib/ui/pacerFigure";
import type { CurveAnalysis } from "@/lib/analysis/curve";

const roles = Object.keys(TYPE) as TypeRole[];

describe("Training view – readable from 3 m (sizes as data)", () => {
  it("nothing is smaller than 24 px at 1280 × 720", () => {
    expect(MIN_PX).toBe(24);
    for (const r of roles) expect(TYPE[r], r).toBeGreaterThanOrEqual(MIN_PX);
  });

  it("labels are at least 0.45 × the number they describe", () => {
    expect(LABEL_RATIO).toBe(0.45);
    for (const [num, label] of LABEL_PAIRS) expect(TYPE[label] / TYPE[num], `${label} / ${num}`).toBeGreaterThanOrEqual(LABEL_RATIO);
  });

  it("every *Label / *Text role is paired with its number", () => {
    const paired = new Set(LABEL_PAIRS.map(([, l]) => l));
    for (const r of roles) if (/(Label|Text)$/.test(r)) expect(paired.has(r), r).toBe(true);
  });

  it("the scale never shrinks the type and grows with screen and distance mode", () => {
    expect(viewScale(1280, 720)).toBe(1);
    expect(viewScale(800, 600)).toBe(1);
    expect(viewScale(768, 1024)).toBe(1); // tablet portrait
    expect(viewScale(1920, 1080)).toBeCloseTo(1.5);
    expect(viewScale(1280, 720, "tv")).toBe(DISTANCE_SCALE.tv);
    expect(DISTANCE_SCALE.tv).toBeGreaterThan(DISTANCE_SCALE.normal);
    for (const d of VIEW_DISTANCES) for (const [w, h] of [[1024, 768], [1280, 720], [2560, 1440], [768, 1024]])
      for (const r of roles) expect(px(r, viewScale(w, h, d))).toBeGreaterThanOrEqual(MIN_PX);
  });

  it("CSS gets every role as a custom property, and the CSS fallbacks match the table", () => {
    const v = cssVars(1.5);
    expect(v["--vs"]).toBe("1.5");
    for (const r of roles) expect(v[`--fs-${r}`]).toBe(`${Math.round(TYPE[r] * 1.5)}px`);
    const css = readFileSync("src/app/globals.css", "utf8");
    const block = css.slice(css.indexOf("#game-new {"));
    for (const r of roles) expect(block, r).toContain(`--fs-${r}: ${TYPE[r]}px;`);
    // no fixed font size below the minimum in the new view's styles
    const sizes = [...block.matchAll(/font-size:\s*(\d+)px/g)].map((x) => +x[1]);
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(MIN_PX);
  });
});

describe("Training view – gauges follow the target zones", () => {
  const kinds: SegKind[] = ["warm", "base", "sprint", "work", "rest", "cool"];
  it("the green band matches computeZone", () => {
    for (const kind of kinds) {
      const seg = { kind, watt: 100, spm: 22 };
      const b = targetBands(kind, seg.watt, seg.spm);
      for (let p = 0; p <= 220; p += 1) expect(inBand(p, b.power), `${kind} ${p} W`).toBe(computeZone(seg, p, seg.spm).pz === "ok");
      for (let r = 10; r <= 34; r += 0.5) expect(inBand(r, b.rate), `${kind} ${r}/min`).toBe(computeZone(seg, seg.watt, r).sz === "ok");
    }
  });

  it("no power band when a drill has no power target", () => {
    expect(targetBands("base", 100, 22, false).power).toBeNull();
  });

  it("maps values onto the 270° arc and clamps", () => {
    const range = gaugeRange("power", 100);
    expect(range).toEqual([0, 160]);
    expect(gaugeAngle(0, range)).toBe(GAUGE_START);
    expect(gaugeAngle(160, range)).toBeCloseTo(GAUGE_START + GAUGE_SWEEP);
    expect(gaugeAngle(999, range)).toBeCloseTo(GAUGE_START + GAUGE_SWEEP);
    expect(gaugeRange("rate", 22)).toEqual([12, 32]);
  });
});

describe("Training view – content", () => {
  it("gap to the coach boat: +12 m green, −8 m orange", () => {
    expect(gapInfo(12.4)).toEqual({ text: "+12 m", tone: "ok" });
    expect(gapInfo(-7.6)).toEqual({ text: "−8 m", tone: "off" });
    expect(gapInfo(0.2)).toEqual({ text: "0 m", tone: "ok" });
  });

  it("race camera keeps every boat in view", () => {
    for (const [me, coach] of [[100, 105], [100, 40], [500, 900]]) {
      const { span, left } = raceFrame(me, [coach]);
      expect(span).toBeGreaterThanOrEqual(MIN_SPAN);
      for (const d of [me, coach]) { expect(d - BOAT_M).toBeGreaterThanOrEqual(left); expect(d).toBeLessThanOrEqual(left + span); }
    }
  });

  it("segment info: progress, time left and the next segment", () => {
    const plan = makePlan("time", 20, "mod", 50);
    const i = segmentInfo(plan, 10);
    expect(i.index).toBe(0);
    expect(i.left).toBeCloseTo(plan.segs[0].dur - 10);
    expect(i.next).toBe(plan.segs[1]);
    expect(i.frac).toBeCloseTo(10 / plan.segs[0].dur);
    // distance workouts run on the clock too; only the last segment before the cool-down ends with the distance
    const dp = makePlan("dist", 2000, "mod", 50);
    expect(segmentInfo(dp, 30, 2000).unit).toBe("s");
    expect(segmentInfo(dp, dp.warm + 30, 1900).unit).toBe("s");
    setMainEnd(dp, dp.warm + 400, 50);
    expect(segmentInfo(dp, dp.total - dp.cool - 5, 21)).toMatchObject({ unit: "m", left: 21 });
    expect(segmentInfo(dp, dp.total - 5, null).unit).toBe("s");
  });

  it("force fields: the faulty region orange, all green when clean", () => {
    const a = (issues: string[]) => ({ issues } as unknown as CurveAnalysis);
    expect(forceFields(null)).toEqual({ legs: "neutral", back: "neutral", arms: "neutral" });
    expect(forceFields(a([]))).toEqual({ legs: "ok", back: "ok", arms: "ok" });
    expect(forceFields(a(["latePeak"]))).toEqual({ legs: "off", back: "neutral", arms: "neutral" });
    expect(forceFields(a(["jagged"]))).toEqual({ legs: "off", back: "off", arms: "off" });
  });

  it("pacer word only alternates DRIVE / recover", () => {
    expect(pacerWord(null)).toBeNull();
    expect(pacerWord(0.1)).toBe("drive");
    expect(pacerWord(0.5)).toBe("recover");
  });
});

describe("Training view – calm: values change at most once per stroke", () => {
  it("StrokeLatch replaces its value only on a new stroke (or after a pause)", () => {
    const l = new StrokeLatch(0, 3000);
    let v = 10;
    expect(l.update(1, 0, () => v)).toBe(true);
    v = 20;
    for (let t = 16; t < 2000; t += 16) l.update(1, t, () => v);
    expect(l.value).toBe(10);
    l.update(2, 2100, () => v);
    expect(l.value).toBe(20);
    v = 0;
    l.update(2, 5200, () => v); // no stroke for 3 s: falls to the current value
    expect(l.value).toBe(0);
  });
});

describe("Training view – settings", () => {
  it("the removed classic-view choice is dropped; invalid distances are dropped", () => {
    expect("trainingView" in migrateSettings({ trainingView: "classic" } as never)).toBe(false);
    expect(migrateSettings({ viewDistance: "tv" })).toMatchObject({ viewDistance: "tv" });
    expect(migrateSettings({ viewDistance: "far" } as never).viewDistance).toBeUndefined();
  });
});

describe("step test goal line", () => {
  const steps = makeTestPlan(60).segs;
  const step = (n: number) => steps.find((x) => x.kind === "step" && x.n === n)!;
  const T = (over: Partial<TestState> = {}): TestState => ({ lowFor: 0, lowStart: null, warned: -1, result: null, failT: null, hadHr: false, hrGap: 0, hrLost: false, goal: { step: 7, watt: 95 }, ...over });
  it("intro in the warm-up, steps to go, the goal step, beyond it and the result in the cool-down", () => {
    expect(testGoalText(null, steps[0], de.view)).toBe("");
    expect(testGoalText(T(), steps[0], de.view)).toMatch(/Ziel: Stufe 7/);
    expect(testGoalText(T(), step(5), de.view)).toBe("Ziel: Stufe 7 (95 W) · noch 2 Stufen");
    expect(testGoalText(T(), step(6), de.view)).toBe("Ziel: Stufe 7 (95 W) · noch 1 Stufe");
    expect(testGoalText(T(), step(7), de.view)).toBe(de.view.testAtGoal);
    expect(testGoalText(T(), step(9), de.view)).toBe(de.view.testBeyond);
    const result = { map: 91, done: 6, peak: 120, maxSpm: 26, ftp: 68, ref: 65 };
    expect(testGoalText(T({ result, failT: 700 }), steps[0], de.view)).toBe("Ergebnis: 91 W · jetzt locker ausrudern");
  });
});

describe("workout timeline", () => {
  it("normal plans: all segments, the marker at the plan time", () => {
    const p = makePlan("time", 30, "mod", 50);
    const v = timelineView(p, null, p.total / 2);
    expect(v.segs).toHaveLength(p.segs.length);
    expect(v.frac).toBeCloseTo(0.5);
  });
  it("step test: steps up to two past the goal, further while you keep going", () => {
    const p = makeTestPlan(60);
    const T: TestState = { lowFor: 0, lowStart: null, warned: -1, result: null, failT: null, hadHr: false, hrGap: 0, hrLost: false, goal: { step: 7, watt: 95 } };
    const steps = (pt: number) => timelineView(p, T, pt).segs.filter((s) => s.kind === "step").length;
    expect(steps(100)).toBe(9);
    expect(timelineView(p, T, 100).total).toBe(300 + 9 * 60);
    expect(steps(300 + 10 * 60 + 5)).toBe(12); // in step 11
  });
});
