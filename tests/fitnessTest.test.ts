import { describe, expect, it } from "vitest";
import { makeTestPlan } from "@/lib/training/plan";
import { evaluateTest } from "@/lib/training/fitnessTest";
import { ZONES, zoneWattText } from "@/lib/training/zones";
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

describe("Stufentest-Auswertung", () => {
  const log = [{ p: 40, spm: 20 }, { p: 95, spm: 31 }, { p: 70, spm: 26 }];

  it("identisch zum Prototyp", () => {
    for (const ref of [25, 35, 60, 100]) {
      for (let failT = 250; failT < 300 + 30 * 60; failT += 13) {
        expect(plain(evaluateTest(makeTestPlan(ref), failT, log))).toEqual(plain(protoResult(ref, failT, log)));
      }
    }
  });

  it("MAP = letzte volle Stufe plus Anteil der angefangenen Stufe", () => {
    // ref 60 → Stufe 1 = 35 W, +10 W pro Minute; Abbruch 30 s in Stufe 4
    const r = evaluateTest(makeTestPlan(60), 300 + 3 * 60 + 30, log)!;
    expect(r.done).toBe(3);
    expect(r.map).toBe(35 + 2 * 10 + 5);
    expect(r.ftp).toBe(Math.round(60 * 0.75));
    expect(r.ref).toBe(Math.round((60 * 0.72) / 5) * 5);
    expect(r.peak).toBe(95);
    expect(r.maxSpm).toBe(31);
  });

  it("weniger als eine Minute Test ist nicht auswertbar", () => {
    expect(evaluateTest(makeTestPlan(60), 300 + 59, log)).toBeNull();
    expect(evaluateTest(makeTestPlan(60), 200, log)).toBeNull();
    expect(evaluateTest(makeTestPlan(60), 360, log)!.map).toBe(35);
  });

  it("Trainingsbereiche aus der MAP", () => {
    expect(ZONES.map((z) => zoneWattText(100, z))).toEqual(["bis 50 W", "50–65 W", "65–75 W", "75–85 W", "85–100 W", "über 100 W"]);
  });
});
