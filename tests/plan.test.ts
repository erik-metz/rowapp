import { describe, expect, it } from "vitest";
import { mainEnd, buildPlan, coachDistAt, coachTimeAtDist, makePlan, makeTestPlan, MOD_BASE, segAt, TEST_MAX_SPM, testSteps, type Intensity, type Plan } from "@/lib/training/plan";
import { planLabel, runLabel, segLabel } from "@/lib/training/labels";
import { segmentInfo } from "@/lib/ui/viewModel";
import { makeFmt } from "@/lib/format";
import de from "@/lib/i18n/locales/de";
import en from "@/lib/i18n/locales/en";
import { loadPrototype, plain } from "./prototype";

const proto = loadPrototype();
const INTS: Intensity[] = ["easy", "mod", "hard"];

/** The plan as the prototype stores it: German `label` instead of the language-neutral name fields. */
const germanLabels = (plan: Plan) => ({
  ...plan,
  segs: plan.segs.map(({ name: _n, part: _p, parts: _ps, ...s }) => ({ ...s, label: segLabel({ name: _n, part: _p, parts: _ps, n: s.n, spm: s.spm }, de) })),
});

describe("Step test – identical to the prototype (German labels)", () => {
  for (const ref of [20, 35, 60, 120]) {
    it(`Step test · ${ref} W`, () => {
      // deliberate change: the step stroke rate rises half as fast and stops at TEST_MAX_SPM (prototype: up to 34)
      const want = plain(proto.makePlan("test", 0, "mod", ref));
      want.segs.forEach((s: { kind: string; n?: number; spm: number }) => { if (s.kind === "step") s.spm = Math.min(TEST_MAX_SPM, 20 + Math.floor((s.n! - 1) / 2)); });
      // and its warm-up rises from 16 to 18 strokes/min (prototype: 18–20)
      want.segs.filter((s: { kind: string }) => s.kind === "warm").forEach((s: { spm: number }, i: number) => { s.spm = 16 + i; });
      expect(plain(germanLabels(makePlan("test", 0, "mod", ref)))).toEqual(want);
    });
  }
});

/** Time and distance plans no longer follow the prototype (2026-12-22, docs/training-load.md "Session structure"):
 *  the prototype went from a warm-up tied to the distance straight into the full main load. Now: warm-up in
 *  minutes from ≈ 45 % of the steady power at 18 strokes/min, a ramp-up, the main part, a cool-down. */
describe("Session structure", () => {
  const plans: [string, Plan][] = [];
  for (const int of INTS) {
    for (const min of [15, 20, 30, 45, 60, 90]) plans.push([`time ${min} ${int}`, makePlan("time", min, int, 128)]);
    for (const m of [2000, 5000, 10000]) plans.push([`dist ${m} ${int}`, makePlan("dist", m, int, 128)]);
  }
  // main parts under 15 min have no ramp-up (see the test below)
  for (const [name, p] of plans.filter(([, x]) => mainEnd(x) - x.warm >= 900)) {
    it(`${name}: warm-up in whole minutes (3–7), easy and rising; ramp-up; cool-down falling`, () => {
      expect(p.warm % 60).toBe(0);
      expect(p.warm).toBeGreaterThanOrEqual(180);
      expect(p.warm).toBeLessThanOrEqual(420);
      const warm = p.segs.filter((s) => s.kind === "warm"), cool = p.segs.filter((s) => s.kind === "cool");
      const ramp = p.segs.filter((s) => s.name === "ramp");
      expect(warm.reduce((t, s) => t + s.dur, 0)).toBeCloseTo(p.warm);
      expect(warm[0].pf).toBeLessThanOrEqual(0.5);
      expect(warm[0].spm).toBe(18);
      warm.forEach((s, i) => { if (i) expect(s.pf).toBeGreaterThan(warm[i - 1].pf); });
      // the ramp-up follows the warm-up and rises towards the main part
      expect(ramp.length).toBe(2);
      expect(p.segs.indexOf(ramp[0])).toBe(warm.length);
      expect(ramp[0].pf).toBeGreaterThanOrEqual(warm.at(-1)!.pf);
      expect(ramp[1].pf).toBeGreaterThan(ramp[0].pf);
      cool.forEach((s, i) => { if (i) expect(s.pf).toBeLessThan(cool[i - 1].pf); });
      expect(p.segs.at(-1)!.kind).toBe("cool");
    });
  }
  it("10 km moderate at 128 W: a 6-minute warm-up starting at 51 W and 18 strokes/min, not the full load", () => {
    const p = makePlan("dist", 10000, "mod", 128);
    expect(p.warm).toBe(360);
    expect(p.segs[0]).toMatchObject({ kind: "warm", watt: 51, spm: 18 });
    expect(p.segs.filter((s) => s.kind === "warm").map((s) => s.watt)).toEqual([51, 64, 77]);
    expect(p.segs.filter((s) => s.name === "ramp").map((s) => [s.watt, s.spm])).toEqual([[84, 18], [95, 20]]);
  });
  it("moderate: a rate ladder 20 → 22 → 26 strokes/min, the same average load as the old 85 % base", () => {
    const p = makePlan("time", 60, "mod", 100);
    const main = p.segs.filter((s) => s.kind !== "warm" && s.kind !== "cool" && s.name !== "ramp");
    const avg = main.reduce((a, s) => a + s.pf * s.dur, 0) / main.reduce((a, s) => a + s.dur, 0);
    expect(avg).toBeGreaterThan(MOD_BASE - 0.02);
    expect(avg).toBeLessThan(MOD_BASE + 0.02);
    expect([...new Set(main.filter((s) => s.kind === "base").map((s) => s.spm))].sort()).toEqual([20, 22]);
    expect(main.find((s) => s.kind === "sprint")!.spm).toBe(26);
    // nothing in the main part lasts longer than 3 minutes at one target
    for (const s of main) expect(s.dur).toBeLessThanOrEqual(180 + 1e-6);
  });
});

describe("Plan generation – properties", () => {
  it("30 min moderate: 30 min in all, with 4 min warm-up and 3 min cool-down, numbered sprints", () => {
    const p = makePlan("time", 30, "mod", 40);
    expect(p.total).toBeCloseTo(1800);
    expect(p.warm).toBe(240);
    expect(p.cool).toBe(180);
    const sprints = p.segs.filter((s) => s.kind === "sprint");
    expect(sprints.length).toBe(p.nSprint);
    expect(sprints.map((s) => segLabel(s, en))).toEqual(sprints.map((_, i) => `Sprint ${i + 1}/${sprints.length}`));
    expect(sprints[0].watt).toBe(Math.round(40 * 1.2));
    expect(sprints[0].spm).toBe(26);
  });
  it("steady rowing is named by its stroke rate, and goes on as one phase while the rate stays the same", () => {
    const p = makePlan("time", 30, "mod", 115), i = p.segs.findIndex((s) => s.name === "ramp" && s.spm === 20);
    expect(segLabel(p.segs[i], de)).toBe("20 Schläge/min");
    expect(p.segs[i + 1]).toMatchObject({ name: "base", spm: 20 });
    const info = segmentInfo(p, p.segs[i].start + 10);
    // ramp-up and steady at 20: what comes next is the higher rate
    expect(info.next).toMatchObject({ name: "base", spm: 22 });
    expect(info.nextIn).toBeCloseTo(info.next!.start - p.segs[i].start - 10);
    expect(segLabel(info.next!, de)).toBe("22 Schläge/min");
    expect(info.frac).toBeCloseTo(10 / (info.next!.start - p.segs[i].start));
  });
  it("short workouts (< 15 min): 3 min warm-up, 2 min cool-down, no ramp-up", () => {
    const p = buildPlan(600, "easy");
    expect(p.warm).toBe(180);
    expect(p.cool).toBe(120);
    expect(p.segs.some((s) => s.name === "ramp")).toBe(false);
  });
  it("a chosen time is the whole workout, with a main part in it, also when it is short", () => {
    for (const int of INTS) for (const min of [3, 5, 7, 10, 15, 20, 30, 45, 60, 90, 240]) {
      const p = makePlan("time", min, int, 100);
      expect(p.total).toBeCloseTo(min * 60);
      expect(p.warm % 60).toBe(0);
      expect(p.cool % 60).toBe(0);
      expect(p.warm).toBeGreaterThanOrEqual(60);
      expect(p.cool).toBeGreaterThanOrEqual(60);
      expect(mainEnd(p) - p.warm).toBeGreaterThanOrEqual(p.total / 3 - 1);
    }
  });
  it("segments follow each other without gaps", () => {
    for (const int of INTS) {
      const p = makePlan("time", 45, int, 50);
      p.segs.forEach((s, i) => { if (i) expect(s.start).toBeCloseTo(p.segs[i - 1].start + p.segs[i - 1].dur); });
    }
  });
  it("everything lasts whole minutes: warm-up, sprints, cool-down, also in distance workouts", () => {
    for (const int of INTS) for (const p of [makePlan("time", 30, int, 100), makePlan("dist", 5000, int, 100)]) {
      expect(p.warm % 60).toBe(0);
      expect(p.cool % 60).toBe(0);
      const sprints = p.segs.filter((s) => s.kind === "sprint");
      expect(sprints.length).toBeGreaterThan(0);
      // (a distance may end within the last one)
      for (const s of sprints) if (s.start + s.dur < mainEnd(p) - 1) expect(s.dur).toBe(60);
    }
  });
  it("low stroke rates do not ask for more work per stroke than the main steady pace", () => {
    for (const int of INTS) {
      const p = makePlan("time", 45, int, 100), work = (s: { watt: number; spm: number }) => (s.watt * 60) / s.spm;
      const base = Math.max(...p.segs.filter((s) => s.kind === "base" && s.name !== "ramp").map(work), ...p.segs.filter((s) => s.kind === "work").map(work));
      for (const s of p.segs) if (["warm", "cool", "rest"].includes(s.kind) || s.name === "ramp") expect(work(s)).toBeLessThanOrEqual(base + 1);
    }
  });
  it("distance: the coach boat covers exactly the chosen distance in the main part", () => {
    for (const int of INTS) for (const m of [1000, 2000, 5000]) {
      const p = makePlan("dist", m, int, 35);
      expect(coachDistAt(p, mainEnd(p)) - coachDistAt(p, p.warm)).toBeCloseTo(m, 3);
    }
  });
  it("coach distance and time are inverse to each other", () => {
    const p = makePlan("time", 20, "hard", 60);
    for (const t of [0, 100, 500, 900, 1199]) expect(coachTimeAtDist(p, coachDistAt(p, t))).toBeCloseTo(t, 6);
    expect(segAt(p, 1e9)).toBe(p.segs.length - 1);
  });
  it("step test: 5 min warm-up, then 30 steps of 60 s with rising power", () => {
    expect(testSteps(60)).toEqual({ start: 35, inc: 10 });
    expect(testSteps(20)).toEqual({ start: 20, inc: 5 });
    const p = makeTestPlan(60);
    const steps = p.segs.filter((s) => s.kind === "step");
    expect(steps[0].start).toBe(300);
    expect(steps.length).toBe(30);
    expect(steps.slice(0, 3).map((s) => s.watt)).toEqual([35, 45, 55]);
    expect(steps.slice(0, 4).map((s) => s.spm)).toEqual([20, 20, 21, 21]);
    expect(Math.max(...steps.map((s) => s.spm))).toBe(TEST_MAX_SPM);
  });
});

describe("Plan labels", () => {
  const fmtEn = makeFmt("en-US"), fmtDe = makeFmt("de-DE");
  it("per language, with locale number formatting", () => {
    expect(planLabel("time", 30, "mod", en, fmtEn)).toBe("30 min · Moderate");
    expect(planLabel("dist", 5000, "hard", en, fmtEn)).toBe("5,000 m · Hard");
    expect(planLabel("dist", 5000, "hard", de, fmtDe)).toBe("5.000 m · Auf Zug");
    expect(planLabel("dist", 10000, "easy", de, fmtDe)).toBe("10,00 km · Gemütlich");
    expect(planLabel("test", 0, "mod", de, fmtDe)).toBe("Leistungstest");
  });
  it("stored workouts are shown in the active language; unknown keys keep their saved label", () => {
    expect(runLabel({ key: "time|30|mod", label: "30 min · Moderat" }, en, fmtEn)).toBe("30 min · Moderate");
    expect(runLabel({ key: "test", label: "Leistungstest" }, en, fmtEn)).toBe("Fitness test");
    expect(runLabel({ key: "something|else", label: "Alt" }, en, fmtEn)).toBe("Alt");
  });
  it("the easy plan's short sprints are build-ups", () => {
    const p = makePlan("time", 30, "easy", 40);
    expect(p.segs.filter((s) => s.kind === "sprint").every((s) => s.name === "build")).toBe(true);
    expect(segLabel(p.segs.find((s) => s.kind === "sprint")!, de)).toBe("Steigerung 1/" + p.nSprint);
  });
});
