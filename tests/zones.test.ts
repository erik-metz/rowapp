import { describe, expect, it } from "vitest";
import { makePlan } from "@/lib/training/plan";
import { computeZone } from "@/lib/training/zones";
import { loadPrototype, plain } from "./prototype";

const proto = loadPrototype();

describe("Zones – identical to the prototype", () => {
  const plans = [makePlan("time", 30, "hard", 50), makePlan("time", 30, "mod", 50), makePlan("test", 0, "mod", 50)];
  for (const plan of plans) {
    // first segment of each kind (the test's later steps ask for a lower stroke rate than the prototype on purpose)
    const kinds = new Map([...plan.segs].reverse().map((s) => [s.kind, s]));
    for (const [kind, seg] of kinds) {
      it(`segment ${kind} (${plan.intensity})`, () => {
        // the same plan: the zone rules are the prototype's, the plan structure no longer is (see plan.test.ts)
        proto.game.plan = plain(plan);
        proto.game.mode = plan.intensity === "test" ? "test" : "time";
        proto.game.elapsed = seg.start + 1;
        for (const pr of [0, 0.5, 0.85, 0.89, 0.9, 1, 1.2, 1.26, 1.34, 1.36, 2]) {
          for (const ds of [-8, -5, -4, -3, -2, 0, 2, 3, 4, 5, 8]) {
            proto.game.pSmooth = seg.watt * pr;
            proto.dev.spm = seg.spm + ds;
            const want = proto.game.zone();
            expect(computeZone(seg, seg.watt * pr, seg.spm + ds)).toEqual({ pz: want.pz, sz: kind === "sprint" && want.sz === "high" ? "ok" : want.sz }); // no upper limit in a sprint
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
  it("sprint: more power and a higher stroke rate are never too much, but the rate does not replace the power", () => {
    expect(computeZone(sprint, sprint.watt * 2, sprint.spm + 12)).toEqual({ pz: "ok", sz: "ok" });
    expect(computeZone(sprint, sprint.watt * 0.8, sprint.spm + 12).pz).toBe("low");
  });
});
