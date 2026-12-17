import { describe, expect, it } from "vitest";
import { rangeStrokePose, strokePose } from "@/lib/ui/pacer";
import { createRangeMotion, RANGE_BLEND_MS, stepRangeMotion } from "@/lib/ui/pacerFigure";
import { focusView } from "@/lib/ui/viewModel";
import { TECH_SCORED } from "@/lib/training/plan";

const D = 1 / 3;

describe("pacer figure: ranges of motion", () => {
  it("arms only: the arms pull from the catch on, not only after 60 % of the drive", () => {
    const early = rangeStrokePose(D * 0.25, 0.4, D);
    expect(early.drive).toBe(true);
    expect(early.A).toBeGreaterThan(0.15);
    expect(strokePose(D * 0.25, D).A).toBe(0); // the full stroke waits for legs and back
    expect(rangeStrokePose(D * 0.95, 0.4, D).A).toBeCloseTo(1, 5);
    // legs straight and body still in arms only
    expect(rangeStrokePose(0.1, 0.4, D)).toMatchObject({ L: 1, B: 1 });
  });

  it("arms and body: the body swings first, the arms follow, both within the drive", () => {
    const mid = rangeStrokePose(D * 0.3, 0.55, D);
    expect(mid.B).toBeGreaterThan(0.2);
    expect(mid.A).toBe(0);
    expect(rangeStrokePose(D * 0.99, 0.55, D).A).toBeGreaterThan(0.95);
  });

  it("the recovery returns the arms first and ends at the catch pose of the range", () => {
    const end = rangeStrokePose(0.999, 0.4, D);
    expect(end.drive).toBe(false);
    expect(end.A).toBeCloseTo(0, 5);
  });

  it("full slide keeps the full stroke", () => {
    expect(rangeStrokePose(0.2, 1, D)).toEqual(strokePose(0.2, D));
  });
});

describe("pacer figure: change of range", () => {
  it("waits for the next catch, then blends in", () => {
    const m = createRangeMotion(0.4);
    expect(stepRangeMotion(m, 0.4, 0.5, 0)).toEqual([0.4, 0.4, 1]);
    // the next stage is wanted in the middle of the recovery: nothing changes yet
    expect(stepRangeMotion(m, 0.55, 0.6, 100)).toEqual([0.4, 0.4, 1]);
    expect(stepRangeMotion(m, 0.55, 0.9, 200)[1]).toBe(0.4);
    // catch: the new range starts blending
    const [from, to, k] = stepRangeMotion(m, 0.55, 0.02, 300);
    expect([from, to, k]).toEqual([0.4, 0.55, 0]);
    expect(stepRangeMotion(m, 0.55, 0.1, 300 + RANGE_BLEND_MS / 2)[2]).toBeCloseTo(0.5, 5);
    expect(stepRangeMotion(m, 0.55, 0.2, 300 + RANGE_BLEND_MS)[2]).toBe(1);
  });

  it("changes at once when the figure is not rowing", () => {
    const m = createRangeMotion(1);
    expect(stepRangeMotion(m, 0.4, null, 50).slice(0, 2)).toEqual([1, 0.4]);
  });
});

describe("focus view", () => {
  it("shows only the figure in warm-up, cool-down and drills", () => {
    expect(focusView("warm", false)).toBe(true);
    expect(focusView("cool", false)).toBe(true);
    expect(focusView("base", true)).toBe(true);
    expect(focusView("base", false)).toBe(false);
    expect(focusView("sprint", false)).toBe(false);
  });

  it("technique points only outside warm-up and cool-down", () => {
    expect(TECH_SCORED("warm")).toBe(false);
    expect(TECH_SCORED("cool")).toBe(false);
    expect(TECH_SCORED("base")).toBe(true);
    expect(TECH_SCORED("sprint")).toBe(true);
  });
});

describe("technique average of a workout", () => {
  it("leaves out warm-up, cool-down and drills", async () => {
    const { createGameState } = await import("@/lib/training/game");
    const { makePlan } = await import("@/lib/training/plan");
    const { summarize } = await import("@/lib/training/result");
    const { makeFmt } = await import("@/lib/format");
    const en = (await import("@/lib/i18n/locales/en")).default;
    const g = createGameState();
    g.plan = makePlan("time", 5, "mod", 40);
    g.segStats = g.plan.segs.map(() => ({ strokes: 0, inZone: 0, pSum: 0, spmSum: 0, powerOk: 0 }));
    g.elapsed = 20;
    const row = (seg: "warm" | "base" | "cool", q: number, drill?: "arms-only") =>
      ({ t: 0, p: 40, spm: 20, q, inZone: true, dr: 0.8, rc: 2, seg, c: null, is: null, hr: null, ...(drill ? { drill } : {}) });
    g.strokeLog = [row("warm", 10), row("base", 80), row("base", 90), row("base", 0, "arms-only"), row("cool", 20)];
    const res = summarize(g, [], false, 40, en, makeFmt("en-US"));
    expect(res.cards).toContainEqual(["Avg technique", "85 / 100"]);
  });
});
