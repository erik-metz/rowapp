import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildPlan, coachDistAt, coachTimeAtDist, makePlan, makeTestPlan, INTENSITY, MOD_BASE, segAt, TEST_MAX_SPM, testSteps, type Intensity, type Plan } from "@/lib/training/plan";
import { planLabel, runLabel, segLabel } from "@/lib/training/labels";
import { makeFmt } from "@/lib/format";
import de from "@/lib/i18n/locales/de";
import en from "@/lib/i18n/locales/en";
import { loadPrototype, plain } from "./prototype";

const proto = loadPrototype();
const INTS: Intensity[] = ["easy", "mod", "hard"];

/** The plan as the prototype stores it: German `label` instead of the language-neutral name fields. */
const germanLabels = (plan: Plan) => ({
  ...plan,
  segs: plan.segs.map(({ name: _n, part: _p, parts: _ps, ...s }) => ({ ...s, label: segLabel({ name: _n, part: _p, parts: _ps, n: s.n }, de) })),
});

describe("Plan generation – identical to the prototype (German labels)", () => {
  // deliberate change: the moderate base is 85 % of the steady power instead of 95 % (MOD_BASE)
  const modBlock = proto.INTENSITY.mod.block[0], modFill = proto.INTENSITY.mod.fill;
  // deliberate change: the warm-up stroke rate rises from 16 to 18 strokes/min (prototype: up to 19–22)
  const protoWarm = () => (["easy", "mod", "hard"] as const).flatMap((k) => proto.INTENSITY[k].warm.map((w: number[], i: number) => [w, INTENSITY[k].warm[i][1]] as const));
  let warmBefore: number[] = [];
  beforeAll(() => {
    modBlock[3] = MOD_BASE; modFill[2] = MOD_BASE;
    warmBefore = protoWarm().map(([w]) => w[1]);
    protoWarm().forEach(([w, spm]) => { w[1] = spm; });
  });
  afterAll(() => {
    modBlock[3] = 0.95; modFill[2] = 0.95;
    protoWarm().forEach(([w], i) => { w[1] = warmBefore[i]; });
  });
  for (const ref of [20, 35, 60, 120]) {
    for (const int of INTS) {
      for (const min of [3, 10, 15, 20, 30, 45, 60, 90, 240]) {
        it(`Time ${min} min · ${int} · ${ref} W`, () => {
          expect(plain(germanLabels(makePlan("time", min, int, ref)))).toEqual(plain(proto.makePlan("time", min, int, ref)));
        });
      }
      for (const m of [200, 1000, 2000, 5000, 10000]) {
        it(`Distance ${m} m · ${int} · ${ref} W`, () => {
          expect(plain(germanLabels(makePlan("dist", m, int, ref)))).toEqual(plain(proto.makePlan("dist", m, int, ref)));
        });
      }
    }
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

describe("Plan generation – properties", () => {
  it("30 min moderate: 4:30 warm-up, 3:00 cool-down, numbered sprints", () => {
    const p = makePlan("time", 30, "mod", 40);
    expect(p.total).toBeCloseTo(1800);
    expect(p.warm).toBe(270);
    expect(p.cool).toBe(180);
    const sprints = p.segs.filter((s) => s.kind === "sprint");
    expect(sprints.length).toBe(p.nSprint);
    expect(sprints.map((s) => segLabel(s, en))).toEqual(sprints.map((_, i) => `Sprint ${i + 1}/${sprints.length}`));
    expect(sprints[0].watt).toBe(Math.round(40 * 1.35));
    expect(sprints[0].spm).toBe(27);
  });
  it("short workouts (< 15 min): 20 % warm-up, 15 % cool-down", () => {
    const p = buildPlan(600, "easy");
    expect(p.warm).toBe(120);
    expect(p.cool).toBe(90);
  });
  it("segments follow each other without gaps", () => {
    for (const int of INTS) {
      const p = makePlan("time", 45, int, 50);
      p.segs.forEach((s, i) => { if (i) expect(s.start).toBeCloseTo(p.segs[i - 1].start + p.segs[i - 1].dur); });
    }
  });
  it("distance: the coach boat covers exactly the chosen distance", () => {
    for (const int of INTS) for (const m of [1000, 2000, 5000]) expect(makePlan("dist", m, int, 35).coachTotal).toBeCloseTo(m, 3);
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
