import { describe, expect, it } from "vitest";
import { makeTestPlan } from "@/lib/training/plan";
import { evaluateTest } from "@/lib/training/fitnessTest";
import { ZONES, zoneWattText } from "@/lib/training/zones";
import de from "@/lib/i18n/locales/de";
import en from "@/lib/i18n/locales/en";
import { loadPrototype, plain } from "./prototype";

const proto = loadPrototype();

function protoResult(ref: number, failT: number, log: { p: number; spm: number }[]) {
  proto.game.plan = proto.makePlan("test", 0, "mod", ref);
  proto.game.strokeLog = log;
  proto.game.test = { lowFor: 0, lowStart: null, warned: -1, result: null };
  proto.game.finish = () => {};
  proto.game.finishTest(failT);
  return proto.game.test.result;
}

describe("Step-test evaluation", () => {
  const log = [{ p: 40, spm: 20 }, { p: 95, spm: 31 }, { p: 70, spm: 26 }];

  it("identical to the prototype", () => {
    for (const ref of [25, 35, 60, 100]) {
      for (let failT = 250; failT < 300 + 30 * 60; failT += 13) {
        expect(plain(evaluateTest(makeTestPlan(ref), failT, log))).toEqual(plain(protoResult(ref, failT, log)));
      }
    }
  });

  it("MAP = last full step plus share of the started step", () => {
    // ref 60 → step 1 = 35 W, +10 W per minute; stop 30 s into step 4
    const r = evaluateTest(makeTestPlan(60), 300 + 3 * 60 + 30, log)!;
    expect(r.done).toBe(3);
    expect(r.map).toBe(35 + 2 * 10 + 5);
    expect(r.ftp).toBe(Math.round(60 * 0.75));
    expect(r.ref).toBe(Math.round((60 * 0.72) / 5) * 5);
    expect(r.peak).toBe(95);
    expect(r.maxSpm).toBe(31);
  });

  it("less than one minute of test cannot be evaluated", () => {
    expect(evaluateTest(makeTestPlan(60), 300 + 59, log)).toBeNull();
    expect(evaluateTest(makeTestPlan(60), 200, log)).toBeNull();
    expect(evaluateTest(makeTestPlan(60), 360, log)!.map).toBe(35);
  });

  it("training zones from the MAP (German as in the prototype)", () => {
    expect(ZONES.map((z) => zoneWattText(100, z, de))).toEqual(["bis 50 W", "50–65 W", "65–75 W", "75–85 W", "85–100 W", "über 100 W"]);
    expect(ZONES.map((z) => zoneWattText(100, z, en))).toEqual(["up to 50 W", "50–65 W", "65–75 W", "75–85 W", "85–100 W", "over 100 W"]);
    // names and purposes: same as the prototype's table
    expect(ZONES.map((z, i) => [String(z[0]), de.zones.list[i].name, z[1], z[2], de.zones.list[i].use])).toEqual(plain(proto.ZONES));
  });
});
