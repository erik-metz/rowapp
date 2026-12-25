import { describe, expect, it } from "vitest";
import { byRate, makePlan, type Segment } from "@/lib/training/plan";
import { pickCoachHint, type CueState, type RecentStroke } from "@/lib/coach/rules";
import { ISSUE_KEYS, type CoachStyle, type IssueKey, type Phrases } from "@/lib/coach/phrases";
import de from "@/lib/i18n/locales/de";
import { loadPrototype, plain, rng } from "./prototype";

let clock = 0;
const proto = loadPrototype({ now: () => clock });
const RANDOM_ISSUES: IssueKey[] = ["startSlow", "latePeak", "earlyDrop", "dip", "abruptEnd", "jagged", "armsEarly"];
const Z = ["low", "ok", "high"] as const;
/** the prototype calls the friendly coach `nett` */
const PROTO_STYLE: Record<CoachStyle, string> = { friendly: "nett", drill: "drill" };

function randomRecent(r: () => number, n: number): RecentStroke[] {
  const pickZ = () => (r() < 0.55 ? "ok" : Z[Math.floor(r() * 3)]);
  return Array.from({ length: n }, () => {
    const fresh = r() < 0.8;
    const issues = fresh ? RANDOM_ISSUES.filter(() => r() < 0.25) : null;
    return { pz: pickZ(), sz: pickZ(), issues, q: fresh ? Math.round(60 + r() * 40) : null, rushed: r() < 0.3 };
  });
}

/** Label of a segment as the prototype builds it, from the German locale. */
const protoLabel = (s: Segment) => de.segName[s.name] + (s.parts ? ` ${s.part}/${s.parts}` : s.n != null ? ` ${s.n}` : "");

describe("German coach texts – byte-identical to the prototype", () => {
  const plans = [makePlan("time", 30, "easy", 50), makePlan("time", 30, "mod", 50), makePlan("time", 45, "hard", 50), makePlan("test", 0, "mod", 50)];
  const SEG_FNS = ["seg", "testLow", "sprintSoon", "pLow", "sLow", "sHigh", "pHigh"] as const;

  for (const style of ["friendly", "drill"] as CoachStyle[]) {
    const mine: Phrases = de.coach[style];
    const theirs = proto.PHRASES[PROTO_STYLE[style]];
    it(`${style}: every phrase for every segment`, () => {
      for (const plan of plans) {
        // the prototype passes the first segment's label without its counter ("Warm-up 1/3" → "Warm-up")
        expect(mine.go(plan.segs[0])).toBe(theirs.go(protoLabel(plan.segs[0]).replace(/ \d\/\d/, "")));
        for (const s of plan.segs) {
          for (const f of SEG_FNS) {
            // deliberate change: steady rowing is announced by its stroke rate alone (no "Dauerzug"), and the easy plan's short progressions "Steigerung" (kind sprint) instead of the kind
            if (f === "seg" && s.name === "ramp" && style === "drill") { expect(mine.seg(s)).toBe(`Zugrate ${s.spm}! ${s.watt} Watt! Jetzt langsam steigern!`); continue; }
            if (f === "seg" && byRate(s)) { expect(mine.seg(s)).toBe(theirs.seg({ ...s, name: "base", label: "Dauerzug" }).replace(/^Dauerzug[.!] /, "")); continue; }
            if (f === "seg" && style === "friendly" && s.name !== s.kind) { expect(mine.seg(s)).toBe(theirs.seg({ ...s, label: protoLabel(s) }).replace(proto.KIND_NAME[s.kind], de.segName[s.name])); continue; }
            expect(mine[f](s)).toEqual(plain(theirs[f]({ ...s, label: protoLabel(s) })));
          }
        }
      }
      for (const f of ["ready", "sprintDone", "sprintMiss", "finish", "aborted", "test"] as const) expect(mine[f]()).toBe(theirs[f]());
      expect(mine.good()).toEqual(plain(theirs.good()));
      for (const w of [0, 37, 123]) expect(mine.testEnd(w)).toBe(theirs.testEnd(w));
      for (const k of ISSUE_KEYS) expect(mine.issue(k)).toEqual(plain(theirs.issue(k)));
    });
  }

  it("technique tips (short, text, spoken cues)", () => {
    for (const k of ISSUE_KEYS) {
      const { short, text, say } = proto.ISSUES[k];
      expect(de.coach.issues[k]).toEqual(plain({ short, text, say }));
    }
  });

  it("segment names", () => {
    for (const [kind, name] of Object.entries(proto.KIND_NAME)) expect(de.segName[kind as Segment["kind"]]).toBe(name);
  });
});

describe("Coach rules – identical to the prototype", () => {
  it("3000 random situations in all segments, both styles", () => {
    const r = rng(7);
    const plan = makePlan("time", 30, "hard", 50);
    const seen = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      const style: CoachStyle = r() < 0.5 ? "friendly" : "drill";
      // sprints, warm-up and cool-down differ on purpose (no technique hints there, see the behaviour tests)
      const steady = plan.segs.filter((s) => !["sprint", "warm", "cool"].includes(s.kind));
      const seg = steady[Math.floor(r() * steady.length)];
      const recent = randomRecent(r, 3 + Math.floor(r() * 4));
      const t = 100000 + Math.floor(r() * 300000);
      const cue: CueState = { at: t - Math.floor(r() * 40000), key: null, n: { pLow: Math.floor(r() * 3), dip: Math.floor(r() * 3) }, goodAt: t - Math.floor(r() * 200000) };

      // prototype
      clock = t;
      proto.settings.coachStyle = PROTO_STYLE[style];
      // the same plan (its structure is no longer the prototype's, see plan.test.ts)
      proto.game.plan = { ...plain(plan), segs: plan.segs.map((x) => ({ ...plain(x), label: protoLabel(x) })) };
      proto.game.mode = "time";
      proto.game.elapsed = seg.start + 1;
      proto.game.recent = plain(recent);
      proto.game.cue = plain(cue);
      let said: string | null = null;
      proto.voice.hint = (text: string) => { said = text; return true; };
      proto.game.coach();

      const mine = plain(cue);
      const out = pickCoachHint(recent, seg, mine, t, style, de.coach);
      expect(out?.text ?? null).toEqual(said);
      expect(mine.n).toEqual(plain(proto.game.cue.n));
      expect(mine.goodAt).toEqual(proto.game.cue.goodAt);
      if (out) { expect(out.key).toEqual(proto.game.cue.key); seen.add(out.key); }
    }
    // every kind of hint occurred (otherwise the comparison checks too little)
    expect([...seen].sort()).toEqual(["abruptEnd", "dip", "earlyDrop", "good", "jagged", "pHigh", "pLow", "rushed", "sHigh", "sLow", "startSlow", "latePeak", "armsEarly"].sort());
  });
});

describe("Coach rules – behaviour", () => {
  const plan = makePlan("time", 30, "mod", 50);
  const seg = (k: Segment["kind"]) => plan.segs.find((s) => s.kind === k)!;
  const cue = (): CueState => ({ at: 0, key: null, n: {}, goodAt: 0 });
  const many = (x: Partial<RecentStroke>, n = 5): RecentStroke[] => Array.from({ length: n }, () => ({ pz: "ok", sz: "ok", issues: [], q: 70, rushed: false, ...x }));
  const C = de.coach;

  it("at most every 20 s and only after 4 strokes", () => {
    expect(pickCoachHint(many({ pz: "low" }), seg("base"), { ...cue(), at: 50000 }, 69999, "friendly", C)).toBeNull();
    expect(pickCoachHint(many({ pz: "low" }, 3), seg("base"), cue(), 30000, "friendly", C)).toBeNull();
    expect(pickCoachHint(many({ pz: "low" }), seg("base"), cue(), 30000, "friendly", C)?.key).toBe("pLow");
  });
  it("never pushes during the warm-up", () => {
    expect(pickCoachHint(many({ pz: "low", sz: "low" }), seg("warm"), cue(), 30000, "drill", C)).toBeNull();
  });
  it("the friendly coach always speaks during the warm-up", () => {
    const h = pickCoachHint(many({ sz: "high" }), seg("warm"), cue(), 30000, "drill", C);
    expect(h?.text).toBe(`Ganz ruhig, kein Stress. Zugrate etwa ${seg("warm").spm}.`);
  });
  it("\"more force\" technique hints only when the power is not enough", () => {
    expect(pickCoachHint(many({ issues: ["latePeak"] }), seg("base"), cue(), 30000, "friendly", C)).toBeNull();
    const low = many({ issues: ["latePeak"] });
    low[0].pz = low[1].pz = "low";
    expect(pickCoachHint(low, seg("base"), cue(), 30000, "friendly", C)?.key).toBe("latePeak");
    expect(pickCoachHint(many({ issues: ["dip"] }), seg("base"), cue(), 30000, "friendly", C)?.text).toBe(C.friendly.issue("dip")[0]);
  });
  it("no comments on the stroke in warm-up and cool-down, not even praise", () => {
    for (const k of ["warm", "cool"] as const) {
      expect(pickCoachHint(many({ issues: ["dip"], rushed: true }), seg(k), cue(), 300000, "friendly", C)).toBeNull();
      expect(pickCoachHint(many({ q: 95 }), seg(k), cue(), 300000, "friendly", C)).toBeNull();
    }
    expect(pickCoachHint(many({ q: 95 }), seg("base"), cue(), 300000, "friendly", C)?.key).toBe("good");
  });
  it("no technique hints in sprints and test steps, power hints still", () => {
    const hard = makePlan("time", 30, "hard", 50).segs.find((s) => s.kind === "sprint")!;
    const step = makePlan("test", 0, "mod", 50).segs.find((s) => s.kind === "step")!;
    for (const s of [hard, step]) {
      expect(pickCoachHint(many({ issues: ["dip"] }), s, cue(), 30000, "friendly", C)).toBeNull();
      expect(pickCoachHint(many({ rushed: true }), s, cue(), 30000, "friendly", C)).toBeNull();
      expect(pickCoachHint(many({ pz: "low" }), s, cue(), 30000, "friendly", C)?.key).toBe("pLow");
    }
    expect(pickCoachHint(many({ issues: ["dip"] }), seg("base"), cue(), 30000, "friendly", C)?.key).toBe("dip");
  });
  it("phrases alternate", () => {
    const c = cue();
    const a = pickCoachHint(many({ pz: "low" }), seg("base"), c, 30000, "drill", C)!.text;
    const b = pickCoachHint(many({ pz: "low" }), seg("base"), c, 30000, "drill", C)!.text;
    expect(a).not.toBe(b);
  });
  it("praise only for consistently good technique and at most every 2 min", () => {
    const good = many({ q: 90 });
    expect(pickCoachHint(good, seg("base"), cue(), 130000, "friendly", C)?.key).toBe("good");
    expect(pickCoachHint(good, seg("base"), { ...cue(), goodAt: 100000 }, 130000, "friendly", C)).toBeNull();
  });
});
