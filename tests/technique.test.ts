import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOCALES, loadMessages } from "@/lib/i18n";
import { COACH_STYLES } from "@/lib/coach/phrases";
import { makePlan, type Intensity, type Plan } from "@/lib/training/plan";
import { DRILLS, DRILL_IDS, DRILL_CATEGORIES, drillById, warmupSteps, cooldownSteps, type DrillId } from "@/lib/technique/catalog";
import { afterHard, planSlots, BEFORE_SPRINT, settleAfter, settleStart, SLOT_SEC, type TechSlot } from "@/lib/technique/slots";
import { eligible, pickDrill, seededRandom, type SelectContext } from "@/lib/technique/select";
import { createTechState, drillTargets, PREVIEW_SEC, previewLeft, techStroke, techTick, type TechEvent } from "@/lib/technique/engine";
import { deviceCaps, experienceDefaults, migrateDevice, migrateTechnique, techKey, DEFAULT_TECHNIQUE, type Frequency, type TechniqueSettings } from "@/lib/technique/settings";
import { eventSpeech, techPrefetch } from "@/lib/technique/texts";
import { migrateSettings } from "@/lib/training/settings";
import { runLabel } from "@/lib/training/labels";
import { Game } from "@/lib/training/game";
import { dataIn, dev, deviceHooks } from "@/lib/ble/device";
import { forces, forcesIn } from "@/lib/analysis/forces";
import { simCurve } from "@/lib/analysis/curve";
import { makeFmt, speedFromPower } from "@/lib/format";
import { summarize } from "@/lib/training/result";
import en from "@/lib/i18n/locales/en";
import { rng } from "./prototype";

const all = await Promise.all(LOCALES.map(async (l) => [l, await loadMessages(l)] as const));
const tech = (p: Partial<TechniqueSettings>): TechniqueSettings => ({ ...DEFAULT_TECHNIQUE, on: true, ...p });

/** exactly one sentence: ends with a sentence mark and has none inside */
const oneSentence = (s: string) => {
  const t = s.trim();
  return /[.!?。！？]$/.test(t) && !/[.!?](\s|$)/.test(t.slice(0, -1).replace(/\s[!?]$/, "")) && !/[。！？]/.test(t.slice(0, -1));
};

describe("Drill catalog", () => {
  it("has at least 25 drills to pick from, unique ids, every category", () => {
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
    expect(DRILLS.map((d) => d.id).sort()).toEqual([...DRILL_IDS].sort());
    expect(DRILLS.filter((d) => !d.stepOnly).length).toBeGreaterThanOrEqual(25);
    for (const c of DRILL_CATEGORIES) expect(DRILLS.some((d) => d.category === c)).toBe(true);
  });
  it("drills never run in sprint, work, step or test segments", () => {
    for (const d of DRILLS) for (const p of d.phases) expect(["warm", "base", "rest", "cool"]).toContain(p);
  });
  it("sequences only use drills from the catalog", () => {
    const steps = [...warmupSteps("short"), ...warmupSteps("normal"), ...cooldownSteps("short"), ...cooldownSteps("normal"),
      ...DRILLS.flatMap((d) => ("steps" in d.format ? d.format.steps : []))];
    for (const s of steps) expect(drillById(s.drill)).toBeDefined();
  });
  it("advanced and opt-in drills are marked", () => {
    expect(drillById("power-10").level).toBe("advanced");
    expect(drillById("eyes-closed").optIn).toBe(true);
    expect(drillById("feet-out").requires).toContain("adjustableStraps");
    expect(drillById("listen-water").requires).toContain("waterTank");
  });

  for (const [locale, m] of all) {
    it(`${locale}: every drill has a name and, for both coach styles, a one-sentence cue and reminder`, () => {
      for (const id of DRILL_IDS) {
        expect(m.technique.names[id].trim().length, id).toBeGreaterThan(1);
        for (const style of COACH_STYLES) {
          const c = m.technique[style].cues[id];
          expect(oneSentence(c.cue), `${style} ${id}: ${c.cue}`).toBe(true);
          expect(oneSentence(c.remind), `${style} ${id}: ${c.remind}`).toBe(true);
          expect(c.cue).not.toBe(c.remind);
        }
      }
      for (const style of COACH_STYLES) {
        const v = m.technique[style];
        expect(v.end().trim().length).toBeGreaterThan(3);
        expect(v.intro("X", "Y.")).toContain("X");
        expect(v.introNew("X", "Y.")).toMatch(/^Y\..*X/);
        expect(v.stage(2, "X", 10)).toContain("10");
      }
      // the two styles differ
      expect(m.technique.drill.cues["arms-only"].cue).not.toBe(m.technique.friendly.cues["arms-only"].cue);
    });
  }
});

describe("Slot planner", () => {
  const INTS: Intensity[] = ["easy", "mod", "hard"];
  const FREQS: Frequency[] = ["few", "normal", "many"];
  const plans: [string, Plan][] = [];
  for (const int of INTS) {
    for (const min of [5, 10, 15, 20, 30, 45, 60]) plans.push([`time ${min} ${int}`, makePlan("time", min, int, 40)]);
    for (const d of [1000, 2000, 5000, 10000]) plans.push([`dist ${d} ${int}`, makePlan("dist", d, int, 40)]);
  }

  const checkRules = (plan: Plan, slots: TechSlot[]) => {
    const sprints = plan.segs.filter((s) => s.kind === "sprint");
    for (const sl of slots) {
      // every segment the slot covers is steady rowing or recovery
      for (const seg of plan.segs) if (seg.start < sl.start + sl.dur - 1e-6 && seg.start + seg.dur > sl.start + 1e-6) expect(["base", "rest"]).toContain(seg.kind);
      for (const sp of sprints) {
        const before = sl.start + sl.dur <= sp.start - BEFORE_SPRINT + 1e-6;
        const after = sl.start >= sp.start + sp.dur + afterHard(sp) - 1e-6;
        expect(before || after, `slot ${sl.start} vs sprint ${sp.start}`).toBe(true);
      }
    }
    for (let i = 1; i < slots.length; i++) expect(slots[i].start).toBeGreaterThanOrEqual(slots[i - 1].start + slots[i - 1].dur);
  };

  for (const [name, plan] of plans) {
    for (const freq of FREQS) {
      it(`${name} · ${freq}: never in sprints/work, ≥ 20 s before a sprint, recovery first after it`, () => {
        const slots = planSlots(plan, tech({ freq }));
        checkRules(plan, slots);
      });
    }
  }

  it("fitness test: no drills between the steps, only the build-up warm-up when chosen", () => {
    const plan = makePlan("test", 0, "mod", 40);
    expect(planSlots(plan, tech({ freq: "many", warmup: false }))).toEqual([]);
    const slots = planSlots(plan, tech({ freq: "many", warmup: true }));
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({ start: 0, dur: plan.warm, phase: "warm" });
    expect(slots[0].steps!.map((s) => s.drill)).toEqual(["arms-only", "arms-body", "quarter-slide", "half-slide", "full-slide"]);
  });
  it("technique off: no slots (warm-up build-up only when chosen)", () => {
    expect(planSlots(makePlan("time", 30, "mod", 40), { ...DEFAULT_TECHNIQUE })).toEqual([]);
    const w = planSlots(makePlan("time", 30, "mod", 40), { ...DEFAULT_TECHNIQUE, warmup: true });
    expect(w.map((s) => s.phase)).toEqual(["warm", "cool"]);
  });
  it("many: a drill after every sprint, once recovered, that is followed by a calm segment", () => {
    const plan = makePlan("time", 30, "mod", 40);
    const slots = planSlots(plan, tech({ freq: "many" }));
    const sprints = plan.segs.filter((s) => s.kind === "sprint");
    // the drill comes once its announcement fits after the sprint, in the steady segment after the short recovery
    const calmAt = (t: number) => plan.segs.find((x) => t >= x.start && t + SLOT_SEC <= x.start + x.dur && x.kind === "base");
    const followed = sprints.filter((sp) => calmAt(sp.start + sp.dur + afterHard(sp)));
    expect(followed.length).toBeGreaterThan(0);
    for (const sp of followed) expect(slots.some((s) => Math.abs(s.start - (sp.start + sp.dur + afterHard(sp))) < 1e-6)).toBe(true);
  });
  it("normal: after every second sprint (1st, 3rd …)", () => {
    const plan = makePlan("time", 60, "mod", 40);
    const slots = planSlots(plan, tech({ freq: "normal" }));
    const sprints = plan.segs.filter((s) => s.kind === "sprint");
    sprints.forEach((sp, k) => {
      const at = slots.some((s) => Math.abs(s.start - (sp.start + sp.dur + afterHard(sp))) < 1e-6);
      const t = sp.start + sp.dur + afterHard(sp);
      const calm = plan.segs.find((x) => t >= x.start && t + SLOT_SEC <= x.start + x.dur && x.kind === "base");
      if (calm && k % 2 === 0) expect(at, `sprint ${k + 1}`).toBe(true);
    });
  });
  it("many plans more drills than normal, normal more than few; few = one per half", () => {
    for (const min of [30, 45, 60]) {
      const plan = makePlan("time", min, "mod", 40);
      const n = (f: Frequency) => planSlots(plan, tech({ freq: f })).length;
      expect(n("many")).toBeGreaterThan(n("normal"));
      expect(n("normal")).toBeGreaterThanOrEqual(n("few"));
      const few = planSlots(plan, tech({ freq: "few" }));
      expect(few).toHaveLength(2);
      const mid = (plan.warm + plan.total - plan.cool) / 2;
      expect(few[0].start).toBeLessThan(mid);
      expect(few[1].start).toBeGreaterThanOrEqual(mid);
    }
  });
  it("many: base phases over 4 min get a drill (easy plan: 240 s base)", () => {
    const plan = makePlan("time", 30, "easy", 40);
    const slots = planSlots(plan, tech({ freq: "many" }));
    for (const [i, s] of plan.segs.entries()) if (s.kind === "base" && s.dur > 240) expect(slots.some((x) => x.seg === i)).toBe(true);
  });
  it("normal: at least one drill in workouts of 15 min or more", () => {
    for (const int of INTS) for (const min of [15, 20, 30]) {
      // 15 min hard: three minutes after the warm-up the intervals start, no time to settle in first
      if (int === "hard" && min === 15) continue;
      expect(planSlots(makePlan("time", min, int, 40), tech({ freq: "normal" })).length).toBeGreaterThan(0);
    }
  });
  it("hard workouts: drills only in the steady parts, never between the intervals", () => {
    const plan = makePlan("time", 45, "hard", 40);
    const slots = planSlots(plan, tech({ freq: "many" }));
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(plan.segs[s.seg].kind).toBe("base");
  });
  it("the minute before a drill is free for its announcement: no sprint, interval or other drill in it", () => {
    for (const int of INTS) for (const min of [20, 30, 45, 60]) for (const freq of FREQS) {
      const plan = makePlan("time", min, int, 40);
      const slots = planSlots(plan, tech({ freq }));
      for (const sl of slots) {
        const pre = sl.start - PREVIEW_SEC;
        expect(pre).toBeGreaterThanOrEqual(plan.warm - 1e-6);
        for (const x of plan.segs) if (["sprint", "work", "step"].includes(x.kind)) expect(x.start + x.dur <= pre + 1e-6 || x.start >= sl.start - 1e-6).toBe(true);
        for (const o of slots) if (o !== sl) expect(o.start + o.dur <= pre + 1e-6 || o.start >= sl.start + sl.dur - 1e-6).toBe(true);
      }
    }
  });
  it("undisturbed rowing first: after the warm-up, after every sprint or interval and after a drill", () => {
    for (const [name, plan] of plans) for (const freq of FREQS) {
      const slots = planSlots(plan, tech({ freq }));
      slots.forEach((sl, i) => {
        const announced = sl.start - PREVIEW_SEC;
        expect(sl.dur, name).toBe(60);
        expect(announced - plan.warm, name).toBeGreaterThanOrEqual(settleStart(plan) - 1e-6);
        expect(settleStart(plan)).toBeGreaterThanOrEqual(120);
        for (const x of plan.segs) if (["sprint", "work"].includes(x.kind) && x.start < sl.start) expect(announced - x.start - x.dur, name).toBeGreaterThanOrEqual(settleAfter(x) - 1e-6);
        if (i) expect(announced - slots[i - 1].start - slots[i - 1].dur, name).toBeGreaterThanOrEqual(120 - 1e-6);
      });
    }
    expect(settleAfter({ name: "sprint" })).toBe(120);
  });
  it("arms only at a high rate, everything with more of the body at the calm rate of the segment", () => {
    const at = (drill: DrillId) => drillTargets({ watt: 30, spm: 18 }, { slot: 0, id: "pick-drill", steps: [{ drill, strokes: 0 }], step: 0, strokes: 0, stepStrokes: 0, total: null, start: 0, end: 100, reminded: false }).spm;
    expect(at("arms-only")).toBe(32);
    for (const d of ["arms-body", "quarter-slide", "half-slide", "full-slide"] as const) expect(at(d)).toBe(18);
  });
  it("distance workouts: slots inside the main part", () => {
    const plan = makePlan("dist", 5000, "mod", 40);
    const slots = planSlots(plan, tech({ freq: "many" }));
    expect(slots.length).toBeGreaterThan(2);
    for (const s of slots) { expect(s.start).toBeGreaterThan(plan.warm); expect(s.start + s.dur).toBeLessThanOrEqual(plan.total - plan.cool + 1e-6); }
  });
  it("warm-up build-up covers the warm-up; the reverse ends the cool-down", () => {
    const plan = makePlan("time", 30, "mod", 40);
    const slots = planSlots(plan, tech({ warmup: true }));
    const w = slots[0], c = slots[slots.length - 1];
    expect(w).toMatchObject({ start: 0, dur: plan.warm, phase: "warm" });
    expect(w.steps!.map((s) => s.drill)).toEqual(["arms-only", "arms-body", "quarter-slide", "half-slide", "full-slide"]);
    expect(c.phase).toBe("cool");
    expect(c.start + c.dur).toBeCloseTo(plan.total);
    expect(c.start).toBeGreaterThanOrEqual(plan.total - plan.cool - 1e-6);
    expect(c.steps!.at(-1)!.drill).toBe("arms-only");
    expect(planSlots(plan, tech({ warmup: true, warmupLen: "short" }))[0].steps).toHaveLength(3);
  });
});

describe("Drill selection", () => {
  const ctx = (p: Partial<SelectContext> = {}): SelectContext => ({
    phase: "base", level: "basic", optIn: false, caps: deviceCaps({ type: "water", straps: true }, true), log: {}, session: [], now: 1e12, random: seededRandom(7), ...p,
  });
  const session = (c: SelectContext, n: number) => {
    for (let i = 0; i < n; i++) { const d = pickDrill(c); if (!d) break; c.session.push(d.id); }
    return c.session;
  };

  it("is deterministic with a seeded random", () => {
    expect(session(ctx({ random: seededRandom(3) }), 10)).toEqual(session(ctx({ random: seededRandom(3) }), 10));
    expect(session(ctx({ random: seededRandom(3) }), 10)).not.toEqual(session(ctx({ random: seededRandom(4) }), 10));
  });
  it("no immediate repeats and no repeats in a session while others are left; categories rotate", () => {
    for (let seed = 1; seed < 40; seed++) {
      const ids = session(ctx({ random: seededRandom(seed) }), 12);
      expect(new Set(ids).size).toBe(ids.length);
      for (let i = 1; i < ids.length; i++) expect(drillById(ids[i]).category, ids.join(",")).not.toBe(drillById(ids[i - 1]).category);
    }
    // more picks than drills: still never twice in a row
    const c = ctx({ phase: "rest" });
    const ids = session(c, 12);
    for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
  });
  it("least recently used first", () => {
    const recent: Partial<Record<DrillId, number>> = {};
    for (const d of DRILLS) recent[d.id] = 1e12 - 3600_000; // everything done an hour ago …
    delete recent["hang"]; // … except one
    for (let seed = 1; seed < 10; seed++) expect(pickDrill(ctx({ log: recent, random: seededRandom(seed) }))!.id).toBe("hang");
  });
  it("advanced and opt-in drills only when enabled", () => {
    const pickAll = (p: Partial<SelectContext>) => new Set(session(ctx(p), 60));
    const basic = pickAll({});
    expect(basic.has("power-10")).toBe(false);
    expect(basic.has("eyes-closed")).toBe(false);
    const adv = pickAll({ level: "advanced" });
    expect(adv.has("power-10")).toBe(true);
    expect(adv.has("eyes-closed")).toBe(false);
    const opt = pickAll({ level: "advanced", optIn: true });
    expect(opt.has("eyes-closed")).toBe(true);
    expect(opt.has("feet-out")).toBe(true);
  });
  it("respects what the machine has (requires)", () => {
    const air = ctx({ level: "advanced", optIn: true, caps: deviceCaps({ type: "air", straps: false }, false) });
    expect(eligible(drillById("listen-water"), air)).toBe(false);
    expect(eligible(drillById("feet-out"), air)).toBe(false);
    expect(new Set(session(air, 60)).has("listen-water")).toBe(false);
    expect(eligible(drillById("listen-water"), ctx())).toBe(true);
  });
  it("only drills allowed in the phase (recovery segments: calm posture drills)", () => {
    const ids = session(ctx({ phase: "rest" }), 10);
    expect(ids.length).toBeGreaterThan(2);
    for (const id of ids) expect(drillById(id).phases).toContain("rest");
  });
});

describe("Drill engine", () => {
  it("warm-up build-up: stages change by stroke count, the last runs until the warm-up ends", () => {
    const plan = makePlan("time", 30, "mod", 40);
    const slots = planSlots(plan, { ...DEFAULT_TECHNIQUE, warmup: true });
    const st = createTechState(slots, ["pick-drill", "reverse-pick"]);
    const ev: TechEvent[] = [];
    ev.push(...techTick(st, 0));
    expect(ev).toEqual([{ type: "start", drill: "pick-drill" }, { type: "stage", n: 1, drill: "arms-only", strokes: 20 }]);
    const stages: [number, DrillId][] = [];
    for (let k = 1; k <= 60; k++) for (const e of techStroke(st, k * 3)) if (e.type === "stage") stages.push([k, e.drill]);
    expect(stages).toEqual([[20, "arms-body"], [30, "quarter-slide"], [40, "half-slide"], [50, "full-slide"]]);
    expect(st.active).not.toBeNull();
    expect(drillTargets({ watt: 30, spm: 18 }, st.active)).toEqual({ watt: 30, spm: 18, power: false });
    expect(techTick(st, plan.warm)).toEqual([{ type: "end", drill: "pick-drill" }]);
    expect(st.active).toBeNull();
  });
  it("drills last as long as their slot with a reminder halfway; drills that name a count end after their strokes", () => {
    const st = createTechState([{ start: 100, dur: 60, phase: "base", seg: 1 }, { start: 300, dur: 60, phase: "base", seg: 3 }], ["consistency", "breathing"]);
    expect(techTick(st, 30)).toEqual([]);
    // a minute ahead, the drill is announced once
    expect(techTick(st, 41)).toEqual([{ type: "preview", drill: "consistency" }]);
    expect(techTick(st, 99)).toEqual([]);
    expect(techTick(st, 100)[0]).toEqual({ type: "start", drill: "consistency" });
    const evs = Array.from({ length: 10 }, (_, k) => techStroke(st, 101 + k * 3)).flat();
    expect(evs).toEqual([{ type: "remind", drill: "consistency" }, { type: "end", drill: "consistency" }]);
    expect(techTick(st, 300)[0]).toEqual({ type: "start", drill: "breathing" });
    expect(techTick(st, 330)).toEqual([{ type: "remind", drill: "breathing" }]);
    expect(techTick(st, 360)).toEqual([{ type: "end", drill: "breathing" }]);
    expect(st.done.map((d) => d.id)).toEqual(["consistency", "breathing"]);
  });
  it("speech: name + one sentence; description first for new rowers; prefetch covers every phrase", () => {
    const ev: TechEvent = { type: "start", drill: "hands-away-pause" };
    expect(eventSpeech(en.technique, "friendly", ev, false)).toBe("Technique: hands-away pause. Pause briefly after the hands go out, then body, then slide.");
    expect(eventSpeech(en.technique, "friendly", ev, true)).toBe("Pause briefly after the hands go out, then body, then slide. This drill is called hands-away pause.");
    const plan = makePlan("time", 30, "mod", 40);
    const slots = planSlots(plan, tech({ freq: "many", warmup: true }));
    const st = createTechState(slots, slots.map((s) => (s.steps ? (s.phase === "warm" ? "pick-drill" : "reverse-pick") : "ratio-1-2")));
    const pre = techPrefetch(en.technique, "drill", st);
    expect(pre).toContain(en.technique.drill.end());
    expect(pre).toContain("Stage 1: arms only, 20 strokes! Legs flat, lean back slightly, arms only, nothing else!");
    expect(pre).toContain(en.technique.drill.cues["ratio-1-2"].remind);
  });
});

describe("Settings and best-run key", () => {
  it("migrates old settings with technique defaults, keeps valid values", () => {
    const s = migrateSettings({});
    expect(s.technique).toEqual(DEFAULT_TECHNIQUE);
    expect(s.device).toEqual({ type: "water", straps: true });
    expect(s.experience).toBeUndefined();
    expect(migrateTechnique({ on: true, freq: "many", level: "x" })).toMatchObject({ on: true, freq: "many", level: "basic" });
    expect(migrateDevice({ type: "air", straps: false })).toEqual({ type: "air", straps: false });
    expect(migrateSettings({ experience: "new" } as never).experience).toBe("new");
    expect(migrateSettings({ experience: "guru" } as never).experience).toBeUndefined();
  });
  it("experience sets the defaults from the plan", () => {
    expect(experienceDefaults("new")).toMatchObject({ on: true, freq: "many", level: "basic", warmup: true });
    expect(experienceDefaults("some")).toMatchObject({ on: true, freq: "normal", level: "basic" });
    expect(experienceDefaults("experienced")).toMatchObject({ on: false, freq: "few", level: "advanced" });
    expect(experienceDefaults("competitive")).toMatchObject({ on: false, level: "advanced" });
  });
  it("separate best-run key with technique; old keys stay valid", () => {
    expect(techKey("time|30|mod", DEFAULT_TECHNIQUE)).toBe("time|30|mod");
    expect(techKey("time|30|mod", undefined)).toBe("time|30|mod");
    expect(techKey("time|30|mod", tech({}))).toBe("time|30|mod|tech");
    expect(techKey("dist|2000|hard", { ...DEFAULT_TECHNIQUE, warmup: true })).toBe("dist|2000|hard|tech");
    expect(techKey("test", tech({}))).toBe("test");
    const fmt = makeFmt("en-US");
    expect(runLabel({ key: "time|30|mod|tech", label: "" }, en, fmt)).toBe("30 min · Moderate · technique");
    expect(runLabel({ key: "time|30|mod", label: "" }, en, fmt)).toBe("30 min · Moderate");
  });
});

describe("Workout with technique drills (simulation)", () => {
  let clock = 0;
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(performance, "now").mockImplementation(() => clock); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  function run(t: TechniqueSettings | undefined, level: number, minutes = 20, experience?: "new", opponent: 0 | 1 | 2 | 3 = 0) {
    const said: string[] = [], saidAt: number[] = [], hintsInDrill: string[] = [], drillPhases = new Set<string>();
    let finished: boolean | null = null, bestKey = "";
    const recorded: DrillId[] = [];
    const game = new Game({
      dev, forces,
      voice: { on: true, say: (x) => { said.push(x); saidAt.push(game.s.elapsed); }, hint: (x) => { said.push(x); saidAt.push(game.s.elapsed); if (game.drillActive()) hintsInDrill.push(x); return true; }, prefetch: () => {} },
      bestRun: (k) => { bestKey = k; return null; }, style: () => "friendly", messages: () => en,
      onStart: () => {}, onFinish: (a) => { finished = a; },
      random: seededRandom(5), forceCurve: () => true, drillLog: { get: () => ({}), record: (id) => recorded.push(id) },
    });
    deviceHooks.onStroke = () => game.onStroke();
    forces.onCurve = (a) => game.onCurve(a, forces.analyses);
    Object.assign(dev, { source: "sim", connected: true, distance: 0, strokes: 0, lastActivity: 0, lastDistAt: 0, power: 0, spm: 0 });
    game.start({ mode: "time", amount: minutes, intensity: "mod", ref: 40, best: true, voice: true, coachStyle: "friendly", technique: t, device: { type: "water", straps: true }, experience, opponent });
    const r = rng(3);
    let dist = 0, strokes = 0, next = 1000, drillStrokes = 0;
    for (clock = 0; clock < (minutes + 25) * 60 * 1000 && finished === null; clock += 50) {
      vi.advanceTimersByTime(50);
      const tg = game.currentTarget();
      const p = tg.watt * level;
      dist += speedFromPower(p) * 0.05;
      if (clock >= next) {
        const cyc = 60 / tg.spm;
        if (game.drillActive()) drillStrokes++;
        dataIn({ power: p, drive: cyc * 0.36, recovery: cyc * 0.64 });
        forcesIn(simCurve(p, cyc, r));
        dataIn({ strokes: ++strokes, distance: dist });
        next = clock + cyc * 1000;
      }
      game.tick();
      if (game.drillActive() && game.s.started && !game.s.paused) drillPhases.add(game.s.opponent.phase);
    }
    return { game, said, saidAt, hintsInDrill, finished, bestKey, recorded, drillStrokes, drillPhases };
  }

  it("every drill is explained a minute before it starts: how, what to watch, goal; nothing is spoken over it", () => {
    const { game, said, saidAt } = run(tech({ freq: "many" }), 1, 30);
    const done = game.s.tech!.done;
    expect(done.length).toBeGreaterThanOrEqual(3);
    for (const d of done) {
      const text = eventSpeech(en.technique, "friendly", { type: "preview", drill: d.id }, false);
      expect(text).toContain(en.technique.guide[d.id].how);
      expect(text).toContain(en.technique.guide[d.id].goal);
      expect(text).toContain(en.technique.friendly.cues[d.id].remind);
      const i = said.indexOf(text);
      expect(i, d.id).toBeGreaterThanOrEqual(0);
      // spoken about a minute ahead, then nothing interrupts it for at least 20 s (segment changes only show a banner)
      expect(d.start - saidAt[i]).toBeGreaterThan(PREVIEW_SEC - 2);
      expect(d.start - saidAt[i]).toBeLessThan(PREVIEW_SEC + 2);
      const next = saidAt.findIndex((t, k) => k > i && said[k] !== text);
      expect(saidAt[next] - saidAt[i]).toBeGreaterThan(20);
    }
    // the drill card's countdown
    expect(previewLeft(null, 0)).toBeNull();
  });

  it("technique off: the workout is unchanged (no drills, plain key)", () => {
    const { game, said, bestKey } = run(undefined, 1, 10);
    expect(game.s.tech).toBeNull();
    expect(bestKey).toBe("time|10|mod");
    expect(said.some((x) => x.startsWith("Technique"))).toBe(false);
  });

  it("drills run, mute the power/rate/technique hints, score a bonus and are excluded from on-target %", () => {
    // rowing at 60 % of the target: outside drills the coach keeps asking for more pressure
    const { game, said, hintsInDrill, bestKey, recorded } = run(tech({ freq: "many" }), 0.6, 20);
    expect(bestKey).toBe("time|20|mod|tech");
    expect(game.s.key).toBe("time|20|mod|tech");
    const done = game.s.tech!.done;
    expect(done.length).toBeGreaterThanOrEqual(2);
    expect(recorded).toEqual(done.map((d) => d.id));
    expect(said.filter((x) => x.startsWith("Technique: ")).length).toBe(done.length);
    expect(said.filter((x) => x === en.technique.friendly.end()).length).toBe(done.length);
    expect(said.some((x) => x.startsWith("More pressure"))).toBe(true);
    expect(hintsInDrill).toEqual([]);
    const drillLog = game.s.strokeLog.filter((x) => x.drill);
    expect(drillLog.length).toBeGreaterThan(10);
    const res = summarize(game.s, forces.analyses, false, 40, en, makeFmt("en-US"));
    const rated = game.s.strokeLog.filter((x) => !x.drill);
    const pct = Math.round((100 * rated.filter((x) => x.inZone).length) / rated.length);
    expect(res.cards.find(([l]) => l === "On target")![1]).toBe(`${pct} %`);
  });

  it("the coach boat rows alongside during drills, even at the hardest level", () => {
    const { game, drillPhases } = run(tech({ freq: "many" }), 1, 20, undefined, 3);
    expect(game.s.tech!.done.length).toBeGreaterThanOrEqual(2);
    expect([...drillPhases]).toEqual(["alongside"]);
    expect(game.s.opponent.level).toBe(3);
  });

  it("technique warm-up: build-up stages by stroke count with a lower rate cap and no power target", () => {
    const { game, said } = run({ ...DEFAULT_TECHNIQUE, warmup: true, warmupLen: "normal" }, 1, 15, "new");
    const i = said.findIndex((x) => x.includes("This drill is called pick drill"));
    expect(i).toBeGreaterThan(0);
    const stages = said.filter((x) => x.startsWith("Stage "));
    expect(stages.slice(0, 5).map((x) => x.split(":")[0])).toEqual(["Stage 1", "Stage 2", "Stage 3", "Stage 4", "Stage 5"]);
    expect(stages[0]).toBe("Stage 1: arms only, 20 strokes. " + en.technique.friendly.cues["arms-only"].cue);
    // warm-up segment announcements are replaced by the drill
    expect(said.some((x) => x.startsWith("Warm-up. Nice and easy"))).toBe(false);
    expect(game.s.tech!.done.map((d) => d.id)).toEqual(["pick-drill", "reverse-pick"]);
    expect(game.s.tech!.done[0].strokes).toBeGreaterThanOrEqual(40);
  });
});
