import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { INTENSITY, makePlan, MOD_BASE } from "@/lib/training/plan";
import { computeZone } from "@/lib/training/zones";
import { loadPrototype } from "./prototype";

const proto = loadPrototype();

describe("Zones – identical to the prototype", () => {
  // the prototype's plan with today's moderate base (MOD_BASE), so both compare the same target watts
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
  const plans = [makePlan("time", 30, "hard", 50), makePlan("time", 30, "mod", 50), makePlan("test", 0, "mod", 50)];
  for (const plan of plans) {
    // first segment of each kind (the test's later steps ask for a lower stroke rate than the prototype on purpose)
    const kinds = new Map([...plan.segs].reverse().map((s) => [s.kind, s]));
    for (const [kind, seg] of kinds) {
      it(`segment ${kind} (${plan.intensity})`, () => {
        proto.game.plan = proto.makePlan(plan.intensity === "test" ? "test" : "time", 30, plan.intensity === "test" ? "mod" : plan.intensity, 50);
        // the test's warm-up stroke rates are set in makeTestPlan (16–18 instead of the prototype's 18–20)
        proto.game.plan.segs.forEach((x: { kind: string; spm: number }, i: number) => { if (x.kind === "warm") x.spm = plan.segs[i].spm; });
        proto.game.mode = plan.intensity === "test" ? "test" : "time";
        proto.game.elapsed = seg.start + 1;
        for (const pr of [0, 0.5, 0.85, 0.89, 0.9, 1, 1.2, 1.26, 1.34, 1.36, 2]) {
          for (const ds of [-8, -5, -4, -3, -2, 0, 2, 3, 4, 5, 8]) {
            proto.game.pSmooth = seg.watt * pr;
            proto.dev.spm = seg.spm + ds;
            const want = proto.game.zone();
            expect(computeZone(seg, seg.watt * pr, seg.spm + ds)).toEqual({ pz: want.pz, sz: want.sz });
          }
        }
      });
    }
  }
});

describe("Zones – generous in warm-up/cool-down", () => {
  const plan = makePlan("time", 30, "mod", 50);
  const warm = plan.segs.find((s) => s.kind === "warm")!;
  const cool = plan.segs.find((s) => s.kind === "cool")!;
  const base = plan.segs.find((s) => s.kind === "base")!;
  const sprint = plan.segs.find((s) => s.kind === "sprint")!;

  it("too little power or stroke rate is no fault in warm-up/cool-down", () => {
    for (const seg of [warm, cool]) {
      expect(computeZone(seg, seg.watt * 0.3, seg.spm - 10)).toEqual({ pz: "ok", sz: "ok" });
    }
  });
  it("warm-up: too much power only above 135 %, stroke rate tolerance ±4", () => {
    expect(computeZone(warm, warm.watt * 1.34, warm.spm + 4).pz).toBe("ok");
    expect(computeZone(warm, warm.watt * 1.36, warm.spm).pz).toBe("high");
    expect(computeZone(warm, warm.watt, warm.spm + 5).sz).toBe("high");
  });
  it("steady: below 90 % = more pressure, above 125 % = ease off, stroke rate ±2", () => {
    expect(computeZone(base, base.watt * 0.89, base.spm).pz).toBe("low");
    expect(computeZone(base, base.watt * 1.26, base.spm).pz).toBe("high");
    expect(computeZone(base, base.watt, base.spm - 3).sz).toBe("low");
    expect(computeZone(base, base.watt, base.spm + 2).sz).toBe("ok");
  });
  it("sprint: much more power is never too much", () => {
    expect(computeZone(sprint, sprint.watt * 2, sprint.spm).pz).toBe("ok");
  });
});
