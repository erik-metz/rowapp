import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Game } from "@/lib/training/game";
import { dataIn, dev, deviceHooks } from "@/lib/ble/device";
import { forces, forcesIn } from "@/lib/analysis/forces";
import { simCurve } from "@/lib/analysis/curve";
import { speedFromPower } from "@/lib/format";
import { summarize } from "@/lib/training/result";
import { rng } from "./prototype";

/** Smoke-Test: ein ganzes simuliertes Training durch die Spiellogik (ohne Browser). */
describe("Spielablauf (Simulation)", () => {
  let clock = 0;
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(performance, "now").mockImplementation(() => clock); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  function run(mode: "time" | "test", amount: number, level: (t: number) => number) {
    const said: string[] = [];
    let finished: boolean | null = null;
    const game = new Game({
      dev, forces,
      voice: { on: true, say: (t) => said.push(t), hint: (t) => { said.push(t); return true; }, prefetch: () => {} },
      bestRun: () => null, style: () => "nett",
      onStart: () => {}, onFinish: (aborted) => { finished = aborted; },
    });
    deviceHooks.onStroke = () => game.onStroke();
    forces.onCurve = (a) => game.onCurve(a, forces.analyses);
    Object.assign(dev, { source: "sim", connected: true, distance: 0, strokes: 0, lastActivity: 0, lastDistAt: 0, power: 0, spm: 0 });
    game.start({ mode, amount, intensity: "mod", ref: 40, best: false, voice: true, coachStyle: "nett" });
    const r = rng(3);
    let dist = 0, strokes = 0, next = 1000;
    for (clock = 0; clock < 40 * 60 * 1000 && finished === null; clock += 50) {
      vi.advanceTimersByTime(50);
      const tg = game.currentTarget();
      const p = tg.watt * level(game.s.elapsed);
      dist += speedFromPower(p) * 0.05;
      if (clock >= next) {
        const cyc = 60 / tg.spm;
        dataIn({ power: p, drive: cyc * 0.36, recovery: cyc * 0.64 });
        forcesIn(simCurve(p, cyc, r));
        dataIn({ strokes: ++strokes, distance: dist });
        next = clock + cyc * 1000;
      }
      game.tick();
    }
    return { game, said, finished };
  }

  it("Zeit-Training: startet mit dem ersten Zug, sagt Abschnitte an, endet planmäßig", () => {
    const { game, said, finished } = run("time", 5, () => 1);
    expect(finished).toBe(false);
    const s = game.s;
    expect(s.elapsed).toBeGreaterThanOrEqual(s.plan!.total);
    expect(s.strokeLog.length).toBeGreaterThan(80);
    expect(s.score).toBeGreaterThan(0);
    expect(said[0]).toMatch(/Training bereit/);
    expect(said).toContain("Los gehts. Warm-up.");
    expect(said.some((t) => t.startsWith("Cooldown."))).toBe(true);
    expect(said.at(-1)).toBe("Geschafft! Super Training.");
    const res = summarize(s, forces.analyses, false, 40);
    expect(res.title).toBe("Geschafft!");
    expect(res.rows.length).toBeGreaterThan(2);
  });

  it("Stufentest: endet, wenn die Stufe nicht mehr gehalten wird, und wertet aus", () => {
    // hält bis 9 min Trainingszeit jede Stufe, danach nur noch 70 %
    const { game, finished } = run("test", 0, (t) => (t < 540 ? 1.02 : 0.7));
    expect(finished).toBe(false);
    const tr = game.s.test!.result!;
    expect(tr).not.toBeNull();
    // Stufen ab 5:00 (ref 40 → 20 W, +5 W/min): 4 volle Stufen bis 9:00, MAP = 35 W + Anteil
    expect(tr.done).toBe(4);
    expect(tr.map).toBeGreaterThanOrEqual(35);
    expect(tr.map).toBeLessThan(40);
  });
});
