/** Plan 10.2–10.5: catalog size, by-need and choose-myself selection, drill checks, points, result section and the
 *  drills stored with the run (account sync payload). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOCALES, loadMessages } from "@/lib/i18n";
import { COACH_STYLES, ISSUE_KEYS } from "@/lib/coach/phrases";
import { CHECK_KINDS, DRILLS, DRILL_CATEGORIES, drillById, type DrillId } from "@/lib/technique/catalog";
import { checkDrill, drillPoints, DRILL_BONUS, DRILL_CHECK_BONUS, type DrillSample } from "@/lib/technique/check";
import { drillTargets, type ActiveDrill } from "@/lib/technique/engine";
import { ISSUE_DRILLS, issueRates, mergeRates, needScore, pastIssueRates, pickDrill, seededRandom, type SelectContext } from "@/lib/technique/select";
import { deviceCaps, migrateTechnique, DEFAULT_TECHNIQUE, type TechniqueSettings } from "@/lib/technique/settings";
import { feedbackSpeech, techPrefetch } from "@/lib/technique/texts";
import { createTechState } from "@/lib/technique/engine";
import { Game } from "@/lib/training/game";
import { history } from "@/lib/training/history";
import { dataIn, dev, deviceHooks } from "@/lib/ble/device";
import { forces, forcesIn } from "@/lib/analysis/forces";
import { simCurve } from "@/lib/analysis/curve";
import { makeFmt, speedFromPower } from "@/lib/format";
import { drillRecords, summarize } from "@/lib/training/result";
import { validRunPayload } from "@/lib/account/historyStats";
import { workoutWrite } from "@/lib/account/workoutRow";
import en from "@/lib/i18n/locales/en";
import { rng } from "./prototype";
import { run as storedRun } from "./helpers/runs";

const all = await Promise.all(LOCALES.map(async (l) => [l, await loadMessages(l)] as const));
const oneSentence = (s: string) => {
  const t = s.trim();
  return /[.!?。！？]$/.test(t) && !/[.!?](\s|$)/.test(t.slice(0, -1).replace(/\s[!?]$/, "")) && !/[。！？]/.test(t.slice(0, -1));
};

describe("Catalog (10.2)", () => {
  it("has 50+ drills to pick from, at least three per category", () => {
    expect(DRILLS.filter((d) => !d.stepOnly).length).toBeGreaterThanOrEqual(50);
    for (const c of DRILL_CATEGORIES) expect(DRILLS.filter((d) => d.category === c && !d.stepOnly).length, c).toBeGreaterThanOrEqual(3);
  });
  it("machine-specific drills declare what they need", () => {
    expect(drillById("listen-water").requires).toEqual(["waterTank"]);
    expect(drillById("feet-out").requires).toEqual(["adjustableStraps"]);
    for (const d of DRILLS) for (const r of d.requires ?? []) expect(["waterTank", "adjustableStraps", "forceCurve"]).toContain(r);
  });
  it("curve-checked drills name the issues they are checked against", () => {
    for (const d of DRILLS) if (d.check?.kind === "curve") expect(d.issues.length, d.id).toBeGreaterThan(0);
  });
  it("every issue maps to drills that list it", () => {
    for (const k of ISSUE_KEYS) {
      expect(ISSUE_DRILLS[k].length).toBeGreaterThan(0);
      for (const id of ISSUE_DRILLS[k]) expect(drillById(id).issues, `${k} → ${id}`).toContain(k);
    }
  });
  for (const [locale, m] of all) {
    it(`${locale}: one-sentence feedback for every check, both coach styles; library and result texts`, () => {
      for (const style of COACH_STYLES) for (const k of CHECK_KINDS) for (const ok of [true, false]) {
        const s = feedbackSpeech(m.technique, style, k, ok);
        expect(oneSentence(s), `${style} ${k} ${ok}: ${s}`).toBe(true);
      }
      const T = m.technique.ui;
      for (const c of DRILL_CATEGORIES) expect(T.categories[c].length).toBeGreaterThan(1);
      for (const k of CHECK_KINDS) { expect(T.checks[k].length).toBeGreaterThan(1); expect(T.measured[k]("1")).toContain("1"); }
      if (locale !== "en") expect(T.library).not.toBe(en.technique.ui.library);
    });
  }
});

describe("Rate ladder targets", () => {
  it("rate steps change the rate every third of the drill and keep the power target", () => {
    const a: ActiveDrill = { slot: 0, id: "rate-steps", steps: null, step: 0, strokes: 0, stepStrokes: 0, total: null, start: 100, end: 160, reminded: false };
    const seg = { watt: 50, spm: 22 };
    expect(drillTargets(seg, a, 105)).toEqual({ watt: 50, spm: 20, power: true });
    expect(drillTargets(seg, a, 125)).toEqual({ watt: 50, spm: 22, power: true });
    expect(drillTargets(seg, a, 150)).toEqual({ watt: 50, spm: 24, power: true });
  });
});

describe("Drill checks (10.5)", () => {
  const s = (p: Partial<DrillSample> = {}, n = 10): DrillSample[] =>
    Array.from({ length: n }, () => ({ p: 40, spm: 20, dr: 1, rc: 2, is: null, tw: 40, ts: 20, ...p }));

  it("feel drills and too few strokes give no result", () => {
    expect(checkDrill("breathing", s())).toBeNull();
    expect(checkDrill("ratio-1-2", s({}, 3))).toBeNull();
  });
  it("pause: recovery longer than before the drill (or ≥ 2.2 × drive without a baseline)", () => {
    expect(checkDrill("catch-pause", s({ rc: 2.6 }), 1.9)).toEqual({ kind: "pause", ok: true, value: 2.6 });
    expect(checkDrill("catch-pause", s({ rc: 2.1 }), 1.9)).toMatchObject({ ok: false });
    expect(checkDrill("finish-pause", s({ rc: 2.4 }))).toMatchObject({ ok: true });
    expect(checkDrill("finish-pause", s({ rc: 1.8 }))).toMatchObject({ ok: false });
  });
  it("ratio: recovery ÷ drive", () => {
    expect(checkDrill("ratio-1-2", s({ dr: 0.9, rc: 1.9 }))).toEqual({ kind: "ratio", ok: true, value: 2.1 });
    expect(checkDrill("ratio-1-2", s({ dr: 1, rc: 1.4 }))).toMatchObject({ ok: false, value: 1.4 });
    expect(checkDrill("ratio-1-3", s({ dr: 1, rc: 2 }))).toMatchObject({ ok: false });
  });
  it("rate: most strokes within ±1.5 of the target rate", () => {
    expect(checkDrill("low-rate-power", s({ spm: 18.5, ts: 18 }))).toMatchObject({ kind: "rate", ok: true, value: 18.5 });
    expect(checkDrill("low-rate-power", s({ spm: 22, ts: 18 }))).toMatchObject({ ok: false });
  });
  it("power: average at least 95 % of the drill target", () => {
    expect(checkDrill("power-10", s({ p: 52, tw: 52 }))).toMatchObject({ kind: "power", ok: true, value: 52 });
    expect(checkDrill("power-10", s({ p: 40, tw: 52 }))).toMatchObject({ ok: false });
  });
  it("consistency: power spread", () => {
    const even = s().map((x, i) => ({ ...x, p: 40 + (i % 2 ? 1 : -1) }));
    const uneven = s().map((x, i) => ({ ...x, p: i % 2 ? 30 : 50 }));
    expect(checkDrill("consistency", even)).toMatchObject({ kind: "consistency", ok: true, value: 3 });
    expect(checkDrill("consistency", uneven)).toMatchObject({ ok: false, value: 25 });
  });
  it("rising: the pressure ladder gets clearly stronger", () => {
    const ladder = Array.from({ length: 30 }, (_, i) => ({ ...s()[0], p: [20, 30, 40][Math.floor(i / 10)] }));
    expect(checkDrill("pressure-ladder", ladder)).toMatchObject({ kind: "rising", ok: true, value: 100 });
    expect(checkDrill("pressure-ladder", s({}, 30))).toMatchObject({ ok: false, value: 0 });
  });
  it("curve: only with force curves; clean = without the drill's own issues", () => {
    expect(checkDrill("smooth-pressure", s())).toBeNull();
    const clean = s({ is: ["rushed"] });
    expect(checkDrill("smooth-pressure", clean)).toMatchObject({ kind: "curve", ok: true, value: 100 });
    const rough = s().map((x, i) => ({ ...x, is: i < 5 ? (["jagged"] as const).slice() : [] }));
    expect(checkDrill("smooth-pressure", rough)).toMatchObject({ ok: false, value: 50 });
  });
  it("points: completion bonus plus the check bonus", () => {
    expect(drillPoints(null)).toBe(DRILL_BONUS);
    expect(drillPoints({ kind: "ratio", ok: false, value: 1 })).toBe(DRILL_BONUS);
    expect(drillPoints({ kind: "ratio", ok: true, value: 2 })).toBe(DRILL_BONUS + DRILL_CHECK_BONUS);
  });
  it("prefetch includes both feedback sentences of measured drills", () => {
    const st = createTechState([{ start: 100, dur: 60, phase: "base", seg: 1 }], ["ratio-1-2"]);
    const pre = techPrefetch(en.technique, "friendly", st);
    expect(pre).toContain(en.technique.friendly.feedback.ratio[0]);
    expect(pre).toContain(en.technique.friendly.feedback.ratio[1]);
  });
});

describe("By need (10.3)", () => {
  const ctx = (p: Partial<SelectContext> = {}): SelectContext => ({
    phase: "base", level: "basic", optIn: false, caps: deviceCaps({ type: "water", straps: true }, true), log: {}, session: [], now: 1e12, random: seededRandom(7), ...p,
  });
  it("issue rates from strokes: curve issues over curve strokes, rushed from drive/recovery", () => {
    const r = issueRates([
      { is: ["jagged"], dr: 1, rc: 1.2 }, { is: [], dr: 1, rc: 2 }, { is: null, dr: 1, rc: 1.3 }, { is: ["jagged", "dip"], dr: 1, rc: 2 },
    ]);
    expect(r).toEqual({ jagged: 2 / 3, dip: 1 / 3, rushed: 0.5 });
    const m = mergeRates({ rushed: 0.6 }, { rushed: 0, dip: 0.3 });
    expect(m.rushed).toBeCloseTo(0.4);
    expect(m.dip).toBe(0.3);
  });
  it("history: the last three runs with stroke data", () => {
    expect(pastIssueRates([storedRun(), storedRun({ strokeData: undefined })])).toEqual({ rushed: 1 / 3 });
    expect(pastIssueRates([])).toEqual({});
  });
  it("need score: primary drills count full, others half, noise is ignored", () => {
    expect(needScore(drillById("ratio-1-2"), { rushed: 0.5 })).toBe(4);
    expect(needScore(drillById("quiet-slide"), { rushed: 0.5 })).toBe(2.5);
    expect(needScore(drillById("ratio-1-2"), { rushed: 0.1 })).toBe(1);
    expect(needScore(drillById("loose-grip"), { rushed: 0.9 })).toBe(1);
  });
  it("a dominant issue picks its drills (seeded, deterministic)", () => {
    for (const [issue, ok] of [["rushed", ISSUE_DRILLS.rushed], ["jagged", ISSUE_DRILLS.jagged], ["startSlow", ISSUE_DRILLS.startSlow]] as const) {
      for (let seed = 1; seed < 20; seed++) {
        const d = pickDrill(ctx({ need: { [issue]: 0.8 }, random: seededRandom(seed) }))!;
        expect([...ok, ...DRILLS.filter((x) => x.issues.includes(issue)).map((x) => x.id)], `${issue} seed ${seed}: ${d.id}`).toContain(d.id);
      }
      expect(pickDrill(ctx({ need: { [issue]: 0.8 }, random: seededRandom(3) }))!.id).toBe(pickDrill(ctx({ need: { [issue]: 0.8 }, random: seededRandom(3) }))!.id);
    }
  });
  it("freshness and variety still apply: no repeats, the next issue drill comes second", () => {
    const c = ctx({ need: { rushed: 0.8 } });
    const ids: DrillId[] = [];
    for (let i = 0; i < 4; i++) { const d = pickDrill(c)!; ids.push(d.id); c.session.push(d.id); }
    expect(new Set(ids).size).toBe(4);
    // a drill done yesterday loses against one never done
    const log = { "ratio-1-2": 1e12 - 86_400_000, "hands-away-pause": 1e12 - 86_400_000, "slow-slide": 1e12 - 86_400_000 } as const;
    for (let seed = 1; seed < 10; seed++) {
      const d = pickDrill(ctx({ need: { rushed: 0.8 }, log: { ...log }, random: seededRandom(seed) }))!;
      expect(["ratio-1-2", "hands-away-pause", "slow-slide"]).not.toContain(d.id);
    }
  });
});

describe("Choose myself (10.4)", () => {
  const ctx = (p: Partial<SelectContext> = {}): SelectContext => ({
    phase: "base", level: "basic", optIn: false, caps: deviceCaps({ type: "water", straps: true }, true), log: {}, session: [], now: 1e12, random: seededRandom(1), ...p,
  });
  it("only the chosen drills, in turn, never twice in a row", () => {
    const chosen: DrillId[] = ["breathing", "ratio-1-2", "legs-only"];
    const c = ctx({ chosen });
    const ids: DrillId[] = [];
    for (let i = 0; i < 7; i++) { const d = pickDrill(c)!; ids.push(d.id); c.session.push(d.id); }
    expect(ids).toEqual(["breathing", "ratio-1-2", "legs-only", "breathing", "ratio-1-2", "legs-only", "breathing"]);
  });
  it("least recently done first; drills that do not fit the phase are skipped", () => {
    const log = { breathing: 1e12 - 1000 };
    expect(pickDrill(ctx({ chosen: ["breathing", "hang"], log }))!.id).toBe("hang");
    expect(pickDrill(ctx({ chosen: ["hang"], phase: "rest" }))).toBeNull();
  });
  it("settings: old values migrate to random, unknown or step-only drills are dropped", () => {
    expect(migrateTechnique({ on: true })).toMatchObject({ select: "random", chosen: [] });
    expect(migrateTechnique({ select: "need", chosen: ["hang", "nope", "full-slide", "hang"] })).toMatchObject({ select: "need", chosen: ["hang"] });
    expect(migrateTechnique({ select: "x" }).select).toBe("random");
  });
});

describe("Workout: drills measured, scored and stored (10.5)", () => {
  let clock = 0;
  const mem = new Map<string, string>();
  beforeEach(() => {
    vi.useFakeTimers(); vi.spyOn(performance, "now").mockImplementation(() => clock);
    mem.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  /** `ratio` = recovery ÷ drive of every stroke */
  function row(t: TechniqueSettings, ratio: number, minutes = 20, pastIssues = {}) {
    const said: string[] = [];
    let finished: boolean | null = null;
    const game = new Game({
      dev, forces,
      voice: { on: true, say: (x) => said.push(x), hint: (x) => { said.push(x); return true; }, prefetch: () => {} },
      bestRun: () => null, style: () => "friendly", messages: () => en,
      onStart: () => {}, onFinish: (a) => { finished = a; },
      random: seededRandom(5), forceCurve: () => true, drillLog: { get: () => ({}), record: () => {} }, pastIssues: () => pastIssues,
    });
    deviceHooks.onStroke = () => game.onStroke();
    forces.onCurve = (a) => game.onCurve(a, forces.analyses);
    Object.assign(dev, { source: "sim", connected: true, distance: 0, strokes: 0, lastActivity: 0, lastDistAt: 0, power: 0, spm: 0 });
    game.start({ mode: "time", amount: minutes, intensity: "mod", ref: 40, best: false, voice: true, coachStyle: "friendly", technique: t, device: { type: "water", straps: true } });
    const r = rng(3);
    let dist = 0, strokes = 0, next = 1000;
    for (clock = 0; clock < (minutes + 10) * 60 * 1000 && finished === null; clock += 50) {
      vi.advanceTimersByTime(50);
      const tg = game.currentTarget();
      dist += speedFromPower(tg.watt) * 0.05;
      if (clock >= next) {
        const cyc = 60 / tg.spm;
        dataIn({ power: tg.watt, drive: cyc / (1 + ratio), recovery: (cyc * ratio) / (1 + ratio) });
        forcesIn(simCurve(tg.watt, cyc, r));
        dataIn({ strokes: ++strokes, distance: dist });
        next = clock + cyc * 1000;
      }
      game.tick();
    }
    return { game, said };
  }
  const tech = (p: Partial<TechniqueSettings>): TechniqueSettings => ({ ...DEFAULT_TECHNIQUE, on: true, freq: "many", ...p });

  it("by need: rushed strokes bring rushed drills; each drill is measured, scored and gets one feedback sentence", () => {
    const { game, said } = row(tech({ select: "need" }), 1.1);
    const done = game.s.tech!.done;
    expect(done.length).toBeGreaterThanOrEqual(2);
    const rushedDrills = DRILLS.filter((d) => d.issues.includes("rushed")).map((d) => d.id);
    // after the first slot (no strokes yet to judge from) every drill works on the rushed recovery
    for (const d of done.slice(1)) expect(rushedDrills, d.id).toContain(d.id);
    for (const d of done) expect(d.points).toBe(d.ok ? DRILL_BONUS + DRILL_CHECK_BONUS : DRILL_BONUS);
    const measured = done.filter((d) => d.check);
    expect(measured.length).toBeGreaterThan(0);
    for (const d of measured) expect(said).toContain(en.technique.friendly.feedback[d.check!][d.ok ? 0 : 1]);
    // with a ratio of 1.1 the ratio drills are not met
    for (const d of done.filter((x) => x.check === "ratio")) expect(d.ok).toBe(false);
  });

  it("result section and stored run: drills with result and points, carried by the sync payload", () => {
    const { game } = row(tech({ select: "choose", chosen: ["ratio-1-2", "consistency"] }), 2.2);
    const done = game.s.tech!.done;
    expect(done.map((d) => d.id).filter((id) => id !== "ratio-1-2" && id !== "consistency")).toEqual([]);
    const ratio = done.find((d) => d.id === "ratio-1-2")!;
    expect(ratio).toMatchObject({ check: "ratio", ok: true });
    expect(ratio.value).toBeCloseTo(2.2, 1);
    const res = summarize(game.s, forces.analyses, false, 40, en, makeFmt("en-US"), { id: "run-1", startedAt: "2026-12-15T10:00:00.000Z" });
    expect(res.drills.length).toBe(done.length);
    expect(res.drills[0]).toMatchObject({ name: en.technique.names[done[0].id], points: done[0].points });
    const r0 = res.drills.find((d) => d.name === en.technique.names["ratio-1-2"])!;
    expect(r0).toMatchObject({ ok: true, result: "well done", measured: "1 : 2.2" });

    const saved = history()[0];
    expect(saved.drills).toEqual(drillRecords(done));
    expect(saved.drills![0]).toMatchObject({ id: done[0].id, result: expect.stringMatching(/good|retry/), points: done[0].points });
    const payload = validRunPayload(saved)!;
    expect(payload.drills).toEqual(saved.drills);
    expect(workoutWrite(payload, true).row.drills).toEqual(saved.drills);
  });

  it("without technique the run has no drills field", () => {
    const { game } = row({ ...DEFAULT_TECHNIQUE }, 2, 5);
    expect(game.s.tech).toBeNull();
    const res = summarize(game.s, forces.analyses, false, 40, en, makeFmt("en-US"));
    expect(res.drills).toEqual([]);
    expect(history()[0].drills).toBeUndefined();
  });
});
