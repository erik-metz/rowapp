import { describe, expect, it } from "vitest";
import { makePlan } from "@/lib/training/plan";
import { computeZone } from "@/lib/training/zones";
import { loadPrototype } from "./prototype";

const proto = loadPrototype();

describe("Zonen – identisch zum Prototyp", () => {
  const plans = [makePlan("time", 30, "hard", 50), makePlan("time", 30, "mod", 50), makePlan("test", 0, "mod", 50)];
  for (const plan of plans) {
    const kinds = new Map(plan.segs.map((s) => [s.kind, s]));
    for (const [kind, seg] of kinds) {
      it(`Abschnitt ${kind} (${plan.intensity})`, () => {
        proto.game.plan = proto.makePlan(plan.intensity === "test" ? "test" : "time", 30, plan.intensity === "test" ? "mod" : plan.intensity, 50);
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

describe("Zonen – Warm-up/Cooldown großzügig", () => {
  const plan = makePlan("time", 30, "mod", 50);
  const warm = plan.segs.find((s) => s.kind === "warm")!;
  const cool = plan.segs.find((s) => s.kind === "cool")!;
  const base = plan.segs.find((s) => s.kind === "base")!;
  const sprint = plan.segs.find((s) => s.kind === "sprint")!;

  it("zu wenig Leistung oder Zugrate ist im Warm-up/Cooldown kein Fehler", () => {
    for (const seg of [warm, cool]) {
      expect(computeZone(seg, seg.watt * 0.3, seg.spm - 10)).toEqual({ pz: "ok", sz: "ok" });
    }
  });
  it("Warm-up: erst über 135 % zu viel Leistung, Zugrate ±4 Toleranz", () => {
    expect(computeZone(warm, warm.watt * 1.34, warm.spm + 4).pz).toBe("ok");
    expect(computeZone(warm, warm.watt * 1.36, warm.spm).pz).toBe("high");
    expect(computeZone(warm, warm.watt, warm.spm + 5).sz).toBe("high");
  });
  it("Dauerzug: unter 90 % = mehr Druck, über 125 % = lockerer, Zugrate ±2", () => {
    expect(computeZone(base, base.watt * 0.89, base.spm).pz).toBe("low");
    expect(computeZone(base, base.watt * 1.26, base.spm).pz).toBe("high");
    expect(computeZone(base, base.watt, base.spm - 3).sz).toBe("low");
    expect(computeZone(base, base.watt, base.spm + 2).sz).toBe("ok");
  });
  it("Sprint: viel mehr Leistung ist nie zu viel", () => {
    expect(computeZone(sprint, sprint.watt * 2, sprint.spm).pz).toBe("ok");
  });
});
