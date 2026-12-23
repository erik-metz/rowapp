import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ATTACK_EARLY, BAND, FOLLOW_MAX, BAND_BOOST, BAND_WAIT, coachSpeed, createOpponent, FINAL_PUSH, inSurge, LINEUP_GAP, opponentPhase,
  OVERTAKE_BONUS, SPRINT_EXTRA, stepOpponent, SURGE, TAUNT_GAP_MS, updateLead,
  type Aggressiveness, type OpponentSegment,
} from "@/lib/training/opponent";
import { coachDistAt, segAt, type Segment, type SegKind } from "@/lib/training/plan";
import { Game } from "@/lib/training/game";
import { dataIn, dev } from "@/lib/ble/device";
import { forces } from "@/lib/analysis/forces";
import { speedFromPower } from "@/lib/format";
import en from "@/lib/i18n/locales/en";
import de from "@/lib/i18n/locales/de";

const seg = (kind: SegKind, watt = 40, extra: Partial<Segment> = {}): Segment =>
  ({ kind, name: kind, dur: 200, pf: 1, spm: 22, start: 0, watt, v: speedFromPower(watt), d0: 0, ...extra });
const ctx = (s: Segment, into = 100, extra: Partial<OpponentSegment> = {}): OpponentSegment =>
  ({ seg: s, into, left: s.dur - into, nextIn: Infinity, ...extra });
const LEVELS: Aggressiveness[] = [1, 2, 3];

describe("coachSpeed per segment type", () => {
  const you = (d: number, power = 40) => ({ d, power });

  it("level 0 follows the plan's target speed in every segment", () => {
    for (const k of ["warm", "base", "sprint", "work", "rest", "cool", "step"] as SegKind[]) {
      const s = seg(k, 55);
      for (const gap of [-50, 0, 50]) expect(coachSpeed({ d: gap, sprintRef: 99 }, you(0, 200), ctx(s), 0)).toBe(s.v);
    }
  });

  it("warm-up and cool-down: rows alongside (your speed, closing the gap)", () => {
    for (const k of ["warm", "cool"] as SegKind[]) for (const a of LEVELS) {
      const s = seg(k, 25), vYou = speedFromPower(30);
      expect(opponentPhase(ctx(s), a)).toBe("alongside");
      expect(coachSpeed({ d: 0, sprintRef: 0 }, you(0, 30), ctx(s), a)).toBeCloseTo(vYou, 9);
      expect(coachSpeed({ d: 5, sprintRef: 0 }, you(0, 30), ctx(s), a)).toBeLessThan(vYou);
      expect(coachSpeed({ d: -5, sprintRef: 0 }, you(0, 30), ctx(s), a)).toBeGreaterThan(vYou);
      expect(coachSpeed({ d: 100, sprintRef: 0 }, you(0, 30), ctx(s), a)).toBeCloseTo(vYou - FOLLOW_MAX, 9);
    }
  });

  it("intervals and test steps: exact pacemaker", () => {
    for (const k of ["work", "rest", "step"] as SegKind[]) for (const a of LEVELS) {
      const s = seg(k, 50);
      expect(opponentPhase(ctx(s), a)).toBe("pace");
      for (const gap of [-80, 0, 80]) expect(coachSpeed({ d: gap, sprintRef: 0 }, you(0, 10), ctx(s), a)).toBe(s.v);
    }
  });

  it("steady phase: target speed while the gap is within the band", () => {
    const s = seg("base", 40);
    for (const a of LEVELS) for (const gap of [-BAND.ahead, -10, 0, 10, BAND.behind])
      expect(coachSpeed({ d: gap, sprintRef: 0 }, you(0), ctx(s, 30), a)).toBe(s.v);
  });

  it("drill flag: alongside at every level, also level 0", () => {
    const s = seg("base", 40);
    for (const a of [0, ...LEVELS] as Aggressiveness[]) {
      expect(opponentPhase(ctx(s, 30, { alongside: true }), a)).toBe("alongside");
      expect(opponentPhase(ctx({ ...s, alongside: true }, 30), a)).toBe("alongside");
    }
  });
});

describe("rubber band", () => {
  const s = seg("base", 40);
  it("waits when you are more than 15 m behind, but never more than the bound", () => {
    for (const a of LEVELS) {
      const v = (gap: number) => coachSpeed({ d: gap, sprintRef: 0 }, { d: 0, power: 40 }, ctx(s, 30), a);
      expect(v(BAND.behind + 5)).toBeLessThan(s.v);
      expect(v(BAND.behind + 10)).toBeLessThan(v(BAND.behind + 5));
      for (const gap of [20, 50, 200, 5000]) expect(v(gap)).toBeGreaterThanOrEqual(s.v * (1 - BAND_WAIT[a]) - 1e-9);
      expect(v(5000)).toBeCloseTo(s.v * (1 - BAND_WAIT[a]), 9);
    }
    // more aggressive opponents wait less
    expect(BAND_WAIT[1]).toBeGreaterThan(BAND_WAIT[2]);
    expect(BAND_WAIT[2]).toBeGreaterThan(BAND_WAIT[3]);
  });

  it("catches up when you are far ahead, bounded", () => {
    for (const a of LEVELS) {
      const v = (gap: number) => coachSpeed({ d: gap, sprintRef: 0 }, { d: 0, power: 40 }, ctx(s, 30), a);
      expect(v(-(BAND.ahead + 5))).toBeGreaterThan(s.v);
      expect(v(-5000)).toBeCloseTo(s.v * (1 + BAND_BOOST), 9);
    }
  });

  it("keeps you in sight when you row slower than the target", () => {
    const o = createOpponent(2), d = { d: 0, power: 25 };
    for (let t = 0; t < 600; t += 0.1) {
      d.d += speedFromPower(25) * 0.1;
      stepOpponent(o, d, ctx(seg("base", 40, { dur: 1000 }), 30), 0.1, 0);
    }
    expect(o.d - d.d).toBeGreaterThan(BAND.behind);
    expect(o.d - d.d).toBeLessThan(BAND.behind + BAND_WAIT[2] / BAND.perMetre + 1);
  });
});

describe("sprint attack", () => {
  const base = seg("base", 40, { dur: 210 }), sprint = seg("sprint", 54, { start: 210, dur: 30 });
  const before = (nextIn: number) => ctx(base, 210 - nextIn, { next: sprint, nextIn });

  it("starts 1 s before the sprint, lines up just ahead before that", () => {
    for (const a of LEVELS) {
      expect(opponentPhase(before(ATTACK_EARLY + 0.01), a)).toBe("lineup");
      expect(opponentPhase(before(ATTACK_EARLY), a)).toBe("attack");
      expect(opponentPhase(before(16), a)).toBe("band");
      expect(opponentPhase(ctx(sprint, 0), a)).toBe("attack");
      expect(opponentPhase(ctx(sprint, 30 - FINAL_PUSH - 0.01), a)).toBe("attack");
      expect(opponentPhase(ctx(sprint, 30 - FINAL_PUSH), a)).toBe("final");
    }
    expect(opponentPhase(before(0.5), 0)).toBe("plan");
    // line-up: closes the gap to just ahead of you
    const vYou = speedFromPower(40);
    expect(coachSpeed({ d: LINEUP_GAP, sprintRef: 0 }, { d: 0, power: 40 }, before(5), 2)).toBeCloseTo(vYou, 9);
  });

  it("rows 5–10 % above your sprint power, at least the sprint target, and pushes again in the last 10 s", () => {
    for (const a of LEVELS) {
      const x = 1 + SPRINT_EXTRA[a];
      expect(x).toBeGreaterThanOrEqual(1.05); expect(x).toBeLessThanOrEqual(1.1);
      expect(coachSpeed({ d: 0, sprintRef: 70 }, { d: 0, power: 70 }, ctx(sprint, 5), a)).toBeCloseTo(speedFromPower(70 * x), 9);
      // weaker than the target: at least the sprint target
      expect(coachSpeed({ d: 0, sprintRef: 30 }, { d: 0, power: 30 }, ctx(sprint, 5), a)).toBeCloseTo(speedFromPower(54 * x), 9);
      // attack 1 s early uses the next (sprint) segment
      expect(coachSpeed({ d: 0, sprintRef: 0 }, { d: 0, power: 40 }, before(0.5), a)).toBeCloseTo(speedFromPower(54 * x), 9);
      // final push
      expect(coachSpeed({ d: 0, sprintRef: 70 }, { d: 0, power: 70 }, ctx(sprint, 25), a)).toBeCloseTo(speedFromPower(70 * x * x), 9);
    }
  });

  it("follows your sprint power slowly, so a kick can beat it", () => {
    const o = createOpponent(2), me = { d: 0, power: 54 };
    for (let t = 0; t < 10; t += 0.1) stepOpponent(o, me, ctx(sprint, t), 0.1, 0);
    expect(o.sprintRef).toBeCloseTo(54, 3);
    me.power = 100; stepOpponent(o, me, ctx(sprint, 10), 0.1, 0);
    expect(o.v).toBeLessThan(speedFromPower(100));
    stepOpponent(o, me, ctx(base, 10), 0.1, 0);
    expect(o.sprintRef).toBe(0);
  });
});

describe("hard mode surges", () => {
  it("20 s surges every few minutes in the steady phase, only at level 3", () => {
    expect(inSurge(SURGE.first - 1, 500)).toBe(false);
    expect(inSurge(SURGE.first, 500)).toBe(true);
    expect(inSurge(SURGE.first + SURGE.dur - 0.1, 500)).toBe(true);
    expect(inSurge(SURGE.first + SURGE.dur, 500)).toBe(false);
    expect(inSurge(SURGE.first + SURGE.every + 1, 500)).toBe(true);
    // not when it would run into the line-up for the next segment
    expect(inSurge(SURGE.first, 20)).toBe(false);
    const s = seg("base", 40, { dur: 400 });
    expect(opponentPhase(ctx(s, SURGE.first + 1), 3)).toBe("surge");
    expect(opponentPhase(ctx(s, SURGE.first + 1), 2)).toBe("band");
    expect(coachSpeed({ d: 0, sprintRef: 0 }, { d: 0, power: 40 }, ctx(s, SURGE.first + 1), 3)).toBeCloseTo(s.v * SURGE.factor, 9);
  });
});

describe("overtake detection", () => {
  it("reports lead changes with hysteresis, not the first lead", () => {
    const o = createOpponent(2);
    o.d = 5; expect(updateLead(o, 0)).toBeNull(); expect(o.lead).toBe("coach");
    o.d = 0.5; expect(updateLead(o, 0)).toBeNull(); expect(o.lead).toBe("coach");
    o.d = -0.5; expect(updateLead(o, 0)).toBeNull();
    o.d = -1.5; expect(updateLead(o, 0)).toBe("you");
    o.d = -1.2; expect(updateLead(o, 0)).toBeNull();
    o.d = 2; expect(updateLead(o, 0)).toBe("coach");
  });
});

describe("Game with the opponent", () => {
  let clock = 0;
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(performance, "now").mockImplementation(() => clock); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  /** A timed workout; `power(game)` gives your power each 50 ms. */
  function run(level: Aggressiveness, power: (g: Game) => number, opts: { minutes?: number; style?: "friendly" | "drill"; until?: (g: Game) => boolean } = {}) {
    const said: { t: string; how: "say" | "hint"; at: number }[] = [];
    const game = new Game({
      dev, forces,
      voice: { on: true, say: (t) => said.push({ t, how: "say", at: clock }), hint: (t) => { said.push({ t, how: "hint", at: clock }); return true; }, prefetch: () => {} },
      bestRun: () => null, style: () => opts.style ?? "friendly", messages: () => en,
      onStart: () => {}, onFinish: () => {},
    });
    Object.assign(dev, { source: "sim", connected: true, distance: 0, strokes: 0, lastActivity: 0, lastDistAt: 0, power: 0, spm: 0 });
    clock = 0;
    game.start({ mode: "time", amount: opts.minutes ?? 8, intensity: "mod", ref: 40, best: false, voice: true, coachStyle: opts.style ?? "friendly", opponent: level });
    let dist = 0, strokes = 0, next = 1000;
    const track: { t: number; d: number; plan: number }[] = [];
    for (clock = 0; clock < 45 * 60 * 1000 && !game.s.finished; clock += 50) {
      vi.advanceTimersByTime(50);
      const p = power(game);
      dist += speedFromPower(p) * 0.05;
      if (clock >= next) { dataIn({ power: p, drive: 1, recovery: 2 }); dataIn({ strokes: ++strokes, distance: dist }); game.onStroke(); next = clock + 2700; }
      game.tick();
      if (game.s.started) track.push({ t: game.s.elapsed, d: game.s.opponent.d, plan: coachDistAt(game.s.plan!, game.s.elapsed) });
      if (opts.until?.(game)) break;
    }
    return { game, said, track };
  }

  it("aggressiveness 0: the coach boat is exactly the old plan boat, no taunts, no bonus", () => {
    const { game, said, track } = run(0, (g) => g.currentTarget().watt * 1.3);
    expect(track.length).toBeGreaterThan(1000);
    for (const x of track) expect(x.d).toBe(x.plan);
    expect(game.s.opponent.overtakes).toBe(0);
    const lines = [...en.opponent.friendly.overtake, ...en.opponent.friendly.attack, ...en.opponent.friendly.passed];
    expect(said.some((x) => lines.includes(x.t))).toBe(false);
  });

  it("the drill switch makes the coach boat row alongside, also at level 0", () => {
    const { game } = run(0, (g) => g.currentTarget().watt * 1.5, { until: (g) => g.s.elapsed > g.s.plan!.warm + 90 });
    game.setOpponentAlongside(true);
    const gap0 = Math.abs(game.s.opponent.d - game.s.dispDist);
    expect(gap0).toBeGreaterThan(20);
    expect(gap0).toBeLessThan(100);
    let d = dev.distance;
    for (let i = 0; i < 2400; i++) {
      clock += 50; d += speedFromPower(60) * 0.05;
      if (i % 20 === 0) dataIn({ power: 60, distance: d });
      game.tick();
    }
    expect(Math.abs(game.s.opponent.d - game.s.dispDist)).toBeLessThan(3);
  });

  it("overtaking in a sprint: banner, spoken line in the coach style, bonus once per sprint", () => {
    // steady on target, sprint: start on target, kick to 2.5× after 12 s
    const power = (g: Game) => {
      const { seg } = g.currentTarget();
      return seg.kind === "sprint" && g.s.elapsed - seg.start > 12 ? seg.watt * 2.5 : seg.watt;
    };
    const { game, said } = run(2, power, { style: "drill", minutes: 15, until: (g) => g.s.opponent.overtakes > 0 && g.s.segIdx > segAt(g.s.plan!, g.s.elapsed - 40) });
    const o = game.s.opponent;
    expect(o.overtakes).toBe(1);
    expect(game.s.banner.text).toBe(en.opponent.overtaken(OVERTAKE_BONUS));
    const line = said.find((x) => en.opponent.drill.overtake.includes(x.t));
    expect(line?.how).toBe("say");
    expect(o.bonusSeg).toBeGreaterThanOrEqual(0);
    expect(game.s.plan!.segs[o.bonusSeg].kind).toBe("sprint");
  });

  it("no bonus for a sprint rowed only on target (the coach stays ahead)", () => {
    const { game } = run(2, (g) => g.currentTarget().watt);
    expect(game.s.opponent.overtakes).toBe(0);
  });

  it("adds the bonus to the score, at most once per sprint, at every level", () => {
    const kick = (g: Game) => { const { seg } = g.currentTarget(); return seg.kind === "sprint" && g.s.elapsed - seg.start > 12 ? seg.watt * 2.5 : seg.watt; };
    const plain = run(0, kick, { minutes: 20 }).game.s;
    for (const a of LEVELS) {
      const s = run(a, kick, { minutes: 20 }).game.s;
      expect(s.opponent.overtakes).toBeGreaterThan(0);
      expect(s.opponent.overtakes).toBeLessThanOrEqual(s.plan!.nSprint);
      expect(s.score - plain.score).toBe(s.opponent.overtakes * OVERTAKE_BONUS);
    }
  });

  it("hard mode: surge taunts are hints, rate-limited", () => {
    const { said } = run(3, (g) => g.currentTarget().watt, { minutes: 30 });
    const taunts = said.filter((x) => [...en.opponent.friendly.attack, ...en.opponent.friendly.passed].includes(x.t));
    expect(taunts.length).toBeGreaterThan(0);
    expect(taunts.every((x) => x.how === "hint")).toBe(true);
    for (let i = 1; i < taunts.length; i++) expect(taunts[i].at - taunts[i - 1].at).toBeGreaterThanOrEqual(TAUNT_GAP_MS);
  });
});

describe("opponent texts", () => {
  it("German lines exist for both styles", () => {
    for (const st of ["friendly", "drill"] as const) for (const k of ["overtake", "attack", "passed"] as const) expect(de.opponent[st][k].length).toBeGreaterThan(0);
    expect(de.opponent.levels).toHaveLength(4);
  });
});
