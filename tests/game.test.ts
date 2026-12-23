import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Game, TEST_HR_LOST_SEC } from "@/lib/training/game";
import { dataIn, dev, deviceHooks } from "@/lib/ble/device";
import { forces, forcesIn } from "@/lib/analysis/forces";
import { simCurve } from "@/lib/analysis/curve";
import { speedFromPower } from "@/lib/format";
import { summarize } from "@/lib/training/result";
import { mainEnd, TEST_COOL_SEC } from "@/lib/training/plan";
import { history, simRuns, tests } from "@/lib/training/history";
import { makeFmt } from "@/lib/format";
import de from "@/lib/i18n/locales/de";
import en from "@/lib/i18n/locales/en";
import type { Messages } from "@/lib/i18n";
import type { TechniqueSettings } from "@/lib/technique/settings";
import { rng } from "./prototype";

/** Smoke test: a whole simulated workout through the game logic (without a browser). */
describe("Game flow (simulation)", () => {
  let clock = 0;
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(performance, "now").mockImplementation(() => clock); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  function run(mode: "time" | "test" | "dist", amount: number, level: (t: number) => number, m: Messages = de,
    extra: { hr?: () => number | null; lastTestMap?: () => number | null; stopAt?: number; technique?: TechniqueSettings; onGame?: (g: Game) => void } = {}) {
    const said: string[] = [];
    let finished: boolean | null = null;
    const game = new Game({
      dev, forces,
      voice: { on: true, say: (t) => said.push(t), hint: (t) => { said.push(t); return true; }, prefetch: () => {} },
      bestRun: () => null, style: () => "friendly", messages: () => m, hr: extra.hr, lastTestMap: extra.lastTestMap,
      onStart: () => {}, onFinish: (aborted) => { finished = aborted; },
    });
    deviceHooks.onStroke = () => game.onStroke();
    forces.onCurve = (a) => game.onCurve(a, forces.analyses);
    Object.assign(dev, { source: "sim", connected: true, distance: 0, strokes: 0, lastActivity: 0, lastDistAt: 0, power: 0, spm: 0 });
    game.start({ mode, amount, intensity: "mod", ref: 40, best: false, voice: true, coachStyle: "friendly", technique: extra.technique });
    extra.onGame?.(game);
    const r = rng(3);
    let dist = 0, strokes = 0, next = 1000;
    for (clock = 0; clock < 90 * 60 * 1000 && finished === null; clock += 50) {
      vi.advanceTimersByTime(50);
      const tg = game.currentTarget();
      if (extra.stopAt != null && game.s.elapsed >= extra.stopAt) { game.tick(); continue; } // stops rowing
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

  it("timed workout: starts with the first stroke, announces segments, ends as planned", () => {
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
    const res = summarize(s, forces.analyses, false, 40, de, makeFmt("de-DE"));
    expect(res.title).toBe("Geschafft!");
    expect(res.rows.length).toBeGreaterThan(2);
    expect(res.rows[0].label).toBe("Warm-up 1/3");
  });

  for (const [name, level] of [["on target", 1], ["much slower", 0.45], ["faster", 1.6]] as const) {
    it(`distance workout, ${name}: warm-up, sprints and cool-down on the clock, 5000 m in the main part`, () => {
      // a fixed share of what the plan first asked for, also when the targets come down
      let g: Game | null = null;
      const { game, finished } = run("dist", 5000, () => level / (g?.currentTarget().seg.ease ?? 1), de, { onGame: (x) => { g = x; } });
      expect(finished).toBe(false);
      const s = game.s, plan = s.plan!, end = mainEnd(plan);
      expect(s.mainDone).toBe(true);
      expect(plan.warm % 60).toBe(0);
      // the chosen distance is rowed without the warm-up, then the whole cool-down follows
      const at = (t: number) => s.track.filter(([x]) => x <= t).at(-1)![1];
      expect(Math.abs(at(end) - at(plan.warm) - 5000)).toBeLessThan(25);
      expect(s.elapsed).toBeGreaterThanOrEqual(end + plan.cool);
      expect(s.elapsed).toBeLessThan(end + plan.cool + 1);
      // every segment that was rowed to its end kept its planned minutes
      for (const x of plan.segs) if (x.kind === "sprint" && x.start + x.dur < end - 1) expect(x.dur).toBe(60);
      expect(s.segStats).toHaveLength(Math.max(s.segStats.length, plan.segs.length));
      expect(plan.segs.filter((x) => x.kind === "cool").map((x) => s.segStats[plan.segs.indexOf(x)].strokes).every((n) => n > 5)).toBe(true);
    });
  }

  it("distance workout with drills: whole minutes, none after the finish, the cool-down sequence still runs", () => {
    const { game } = run("dist", 5000, () => 1.3, en, { technique: { on: true, freq: "many", level: "basic", optIn: false, warmup: true, warmupLen: "normal", select: "random", chosen: [] } });
    const done = game.s.tech!.done, end = mainEnd(game.s.plan!);
    expect(done[0].id).toBe("pick-drill");
    expect(done.at(-1)!.id).toBe("reverse-pick");
    const main = done.slice(1, -1);
    expect(main.length).toBeGreaterThan(1);
    for (const d of main) expect(d.start + d.dur).toBeLessThanOrEqual(end + 0.2);
    expect(main.filter((d) => Math.abs(d.dur - 120) < 0.2).length).toBeGreaterThanOrEqual(main.length - 1);
  });

  it("steady targets that stay out of reach come down for the rest of the workout", () => {
    // 85 % of what the plan first asks for, whatever the target becomes
    let g: Game | null = null;
    const { game } = run("time", 30, () => { const seg = g?.currentTarget().seg; return 0.85 / (seg?.ease ?? 1); }, de, { onGame: (x) => { g = x; } });
    const base = game.s.plan!.segs.filter((x) => x.kind === "base" && x.name === "base");
    expect(base[0].ease).toBeLessThan(1);
    expect(base.at(-1)!.ease).toBeGreaterThan(0.8);
    expect(base.at(-1)!.ease).toBeLessThan(0.95);
    // on target: nothing changes
    expect(run("time", 30, () => 1).game.s.plan!.segs.every((x) => x.ease === undefined)).toBe(true);
  });

  it("speaks and shows the active language", () => {
    const { game, said } = run("time", 5, () => 1, en);
    expect(said[0]).toBe("Workout ready. Your first stroke starts the clock.");
    expect(said).toContain("Let's go. Warm-up.");
    expect(said.at(-1)).toBe("Done! Great workout.");
    const res = summarize(game.s, forces.analyses, false, 40, en, makeFmt("en-US"));
    expect(res.title).toBe("Done!");
    expect(res.cards.map(([l]) => l)).toContain("Avg stroke rate");
  });

  it("step test: ends when the step can no longer be held, and evaluates", () => {
    // holds every step until 9 min workout time, then only 70 %
    const { game, finished } = run("test", 0, (t) => (t < 540 ? 1.02 : 0.7));
    expect(finished).toBe(false);
    const tr = game.s.test!.result!;
    expect(tr).not.toBeNull();
    // steps from 5:00 (ref 40 → 20 W, +5 W/min): 4 full steps until 9:00, MAP = 35 W + share
    expect(tr.done).toBe(4);
    expect(tr.map).toBeGreaterThanOrEqual(35);
    expect(tr.map).toBeLessThan(40);
  });

  it("step test: an easy cool-down follows the last step, then the workout ends with the result kept", () => {
    const { game, said, finished } = run("test", 0, (t) => (t < 540 ? 1.02 : 0.7), de, { hr: () => 120 + Math.floor(clock / 30000) });
    expect(finished).toBe(false);
    const s = game.s, plan = s.plan!, last = plan.segs.at(-1)!;
    expect(last.kind).toBe("cool");
    expect(last.dur).toBe(TEST_COOL_SEC);
    expect(plan.segs.filter((x) => x.kind === "step")).toHaveLength(5);
    expect(s.elapsed).toBeGreaterThanOrEqual(plan.total);
    expect(s.segStats).toHaveLength(plan.segs.length);
    expect(said.filter((t) => t.startsWith("Test beendet"))).toHaveLength(1);
    expect(said.at(-1)).toBe("Geschafft! Super Training.");
    const tr = s.test!.result!;
    expect(tr.maxHr).toBeGreaterThan(130);
    expect(tr.thresholdHr).toBeGreaterThan(120);
    expect(tr.thresholdHr!).toBeLessThan(tr.maxHr!);
    const res = summarize(s, forces.analyses, false, 40, de, makeFmt("de-DE"));
    expect(res.test?.map).toBe(tr.map);
    expect(res.rows.at(-1)!.label).toMatch(/Cooldown/);
  });

  it("step test: a heart-rate strap that stays lost stops the test without a result", () => {
    // strap works for 7 min, then no reading any more (steps start at 5:00)
    const { game, said, finished } = run("test", 0, () => 1.02, de, { hr: () => (clock < 7 * 60000 ? 130 : null) });
    expect(finished).toBe(true);
    const s = game.s;
    expect(s.test!.hrLost).toBe(true);
    expect(s.test!.result).toBeNull();
    expect(s.elapsed).toBeGreaterThan(7 * 60 + TEST_HR_LOST_SEC - 1);
    expect(s.elapsed).toBeLessThan(7 * 60 + TEST_HR_LOST_SEC + 2);
    expect(said.at(-1)).toBe(de.game.testHrLost);
    expect(summarize(s, forces.analyses, true, 40, de, makeFmt("de-DE")).title).toBe(de.result.testHrLost);
  });

  it("step test: a short heart-rate dropout or no strap at all does not stop the test", () => {
    const gap = run("test", 0, (t) => (t < 540 ? 1.02 : 0.7), de,
      { hr: () => (clock > 7 * 60000 && clock < 7 * 60000 + (TEST_HR_LOST_SEC - 3) * 1000 ? null : 130) });
    expect(gap.finished).toBe(false);
    expect(gap.game.s.test!.result).not.toBeNull();
    const none = run("test", 0, (t) => (t < 540 ? 1.02 : 0.7), de, { hr: () => null });
    expect(none.finished).toBe(false);
    expect(none.game.s.test!.result).not.toBeNull();
  });

  it("step test: stopping to row in the cool-down ends the workout (the test still counts)", () => {
    const { game, finished } = run("test", 0, (t) => (t < 540 ? 1.02 : 0.7), de, { stopAt: 600 });
    expect(finished).toBe(false);
    expect(game.s.test!.result).not.toBeNull();
    expect(game.s.elapsed).toBeLessThan(game.s.plan!.total);
  });

  it("result: key numbers, comparison with the best run and time in heart-rate zones", () => {
    const { game } = run("time", 5, () => 1, de, { hr: () => 100 + Math.floor(clock / 10000) });
    const s = game.s;
    s.bestGhost = { date: "", key: s.key, label: "", complete: true, secs: 300, dist: Math.round(s.dispDist) - 25, avgP: 0, score: 0, quality: null, inZone: 0, strokes: 0, kcal: 0, track: [] };
    const res = summarize(s, forces.analyses, false, 40, de, makeFmt("de-DE"), {}, false, 180);
    expect(res.label).toBe("5 min · Moderat");
    expect(res.hero.secs).toBeGreaterThanOrEqual(300);
    expect(res.compare).toEqual({ kind: "dist", delta: 25 });
    expect(res.hr!.zones).toHaveLength(5);
    expect(res.hr!.zones!.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(res.rows.every((r) => r.targetW > 0 && r.inZonePct >= 0)).toBe(true);
    // without a maximum: no zones; aborted: no comparison
    const res2 = summarize(s, forces.analyses, true, 40, de, makeFmt("de-DE"));
    expect(res2.hr!.zones).toBeNull();
    expect(res2.compare).toBeNull();
  });

  it("simulated workouts are kept out of the history, the tests and the steady-power suggestion", () => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) });
    try {
      const { game } = run("test", 0, (t) => (t < 540 ? 1.02 : 0.7));
      const res = summarize(game.s, forces.analyses, false, 40, de, makeFmt("de-DE"), {}, true);
      expect(res.sim).toBe(true);
      expect(res.refSuggestion).toBeNull();
      expect(history()).toHaveLength(0);
      expect(tests()).toHaveLength(0);
      expect(simRuns()).toHaveLength(1);
      expect(simRuns()[0].test?.map).toBe(game.s.test!.result!.map);
      summarize(game.s, forces.analyses, false, 40, de, makeFmt("de-DE"));
      expect(history()).toHaveLength(1);
      expect(tests()).toHaveLength(1);
    } finally { vi.unstubAllGlobals(); }
  });

  it("step test: the goal step comes from the last test, else from the steady power", () => {
    const g1 = run("test", 0, (t) => (t < 400 ? 1.02 : 0.5), de, { lastTestMap: () => 52 }).game;
    // ref 40 → steps 20 W + 5 W: 52 W is reached in step 8 (55 W)
    expect(g1.s.test!.goal).toEqual({ step: 8, watt: 55 });
    const g2 = run("test", 0, (t) => (t < 400 ? 1.02 : 0.5)).game;
    // no test yet: ≈ 40 / 0.72 = 56 W → step 9 (60 W)
    expect(g2.s.test!.goal).toEqual({ step: 9, watt: 60 });
  });
});
