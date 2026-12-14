import { describe, expect, it } from "vitest";
import { buildPlan, coachDistAt, coachTimeAtDist, makePlan, makeTestPlan, segAt, testSteps, type Intensity } from "@/lib/training/plan";
import { loadPrototype, plain } from "./prototype";

const proto = loadPrototype();
const INTS: Intensity[] = ["easy", "mod", "hard"];

describe("Planerzeugung – identisch zum Prototyp", () => {
  for (const ref of [20, 35, 60, 120]) {
    for (const int of INTS) {
      for (const min of [3, 10, 15, 20, 30, 45, 60, 90, 240]) {
        it(`Zeit ${min} min · ${int} · ${ref} W`, () => {
          expect(plain(makePlan("time", min, int, ref))).toEqual(plain(proto.makePlan("time", min, int, ref)));
        });
      }
      for (const m of [200, 1000, 2000, 5000, 10000]) {
        it(`Strecke ${m} m · ${int} · ${ref} W`, () => {
          expect(plain(makePlan("dist", m, int, ref))).toEqual(plain(proto.makePlan("dist", m, int, ref)));
        });
      }
    }
    it(`Stufentest · ${ref} W`, () => {
      expect(plain(makePlan("test", 0, "mod", ref))).toEqual(plain(proto.makePlan("test", 0, "mod", ref)));
    });
  }
});

describe("Planerzeugung – Eigenschaften", () => {
  it("30 min Moderat: 4:30 Warm-up, 3:00 Cooldown, Sprints nummeriert", () => {
    const p = makePlan("time", 30, "mod", 40);
    expect(p.total).toBeCloseTo(1800);
    expect(p.warm).toBe(270);
    expect(p.cool).toBe(180);
    const sprints = p.segs.filter((s) => s.kind === "sprint");
    expect(sprints.length).toBe(p.nSprint);
    expect(sprints.map((s) => s.label)).toEqual(sprints.map((_, i) => `Sprint ${i + 1}/${sprints.length}`));
    expect(sprints[0].watt).toBe(Math.round(40 * 1.35));
    expect(sprints[0].spm).toBe(27);
  });
  it("kurze Trainings (< 15 min): 20 % Warm-up, 15 % Cooldown", () => {
    const p = buildPlan(600, "easy");
    expect(p.warm).toBe(120);
    expect(p.cool).toBe(90);
  });
  it("Abschnitte schließen lückenlos aneinander an", () => {
    for (const int of INTS) {
      const p = makePlan("time", 45, int, 50);
      p.segs.forEach((s, i) => { if (i) expect(s.start).toBeCloseTo(p.segs[i - 1].start + p.segs[i - 1].dur); });
    }
  });
  it("Strecke: Coach-Boot fährt genau die gewählte Strecke", () => {
    for (const int of INTS) for (const m of [1000, 2000, 5000]) expect(makePlan("dist", m, int, 35).coachTotal).toBeCloseTo(m, 3);
  });
  it("Coach-Strecke und -Zeit sind zueinander invers", () => {
    const p = makePlan("time", 20, "hard", 60);
    for (const t of [0, 100, 500, 900, 1199]) expect(coachTimeAtDist(p, coachDistAt(p, t))).toBeCloseTo(t, 6);
    expect(segAt(p, 1e9)).toBe(p.segs.length - 1);
  });
  it("Stufentest: 5 min Warm-up, dann 30 Stufen à 60 s mit steigender Leistung", () => {
    expect(testSteps(60)).toEqual({ start: 35, inc: 10 });
    expect(testSteps(20)).toEqual({ start: 20, inc: 5 });
    const p = makeTestPlan(60);
    const steps = p.segs.filter((s) => s.kind === "step");
    expect(steps[0].start).toBe(300);
    expect(steps.length).toBe(30);
    expect(steps.slice(0, 3).map((s) => s.watt)).toEqual([35, 45, 55]);
    expect(steps.map((s) => s.spm).slice(-1)[0]).toBe(34);
  });
});
