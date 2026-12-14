import { describe, expect, it } from "vitest";
import { makePlan, type Segment } from "@/lib/training/plan";
import { pickCoachHint, type CueState, type RecentStroke } from "@/lib/coach/rules";
import { PHRASES, type CoachStyle, type IssueKey } from "@/lib/coach/phrases";
import { loadPrototype, plain, rng } from "./prototype";

let clock = 0;
const proto = loadPrototype({ now: () => clock });
const ISSUE_KEYS: IssueKey[] = ["startSlow", "latePeak", "earlyDrop", "dip", "abruptEnd", "jagged", "armsEarly"];
const Z = ["low", "ok", "high"] as const;

function randomRecent(r: () => number, n: number): RecentStroke[] {
  const pickZ = () => (r() < 0.55 ? "ok" : Z[Math.floor(r() * 3)]);
  return Array.from({ length: n }, () => {
    const fresh = r() < 0.8;
    const issues = fresh ? ISSUE_KEYS.filter(() => r() < 0.25) : null;
    return { pz: pickZ(), sz: pickZ(), issues, q: fresh ? Math.round(60 + r() * 40) : null, rushed: r() < 0.3 };
  });
}

describe("Coach-Regeln – identisch zum Prototyp", () => {
  it("3000 zufällige Situationen in allen Abschnitten, beide Stile", () => {
    const r = rng(7);
    const plan = makePlan("time", 30, "hard", 50);
    const seen = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      const style: CoachStyle = r() < 0.5 ? "nett" : "drill";
      const seg = plan.segs[Math.floor(r() * plan.segs.length)];
      const recent = randomRecent(r, 3 + Math.floor(r() * 4));
      const t = 100000 + Math.floor(r() * 300000);
      const cue: CueState = { at: t - Math.floor(r() * 40000), key: null, n: { pLow: Math.floor(r() * 3), dip: Math.floor(r() * 3) }, goodAt: t - Math.floor(r() * 200000) };

      // Prototyp
      clock = t;
      proto.settings.coachStyle = style;
      proto.game.plan = proto.makePlan("time", 30, "hard", 50);
      proto.game.mode = "time";
      proto.game.elapsed = seg.start + 1;
      proto.game.recent = plain(recent);
      proto.game.cue = plain(cue);
      let said: string | null = null;
      proto.voice.hint = (text: string) => { said = text; return true; };
      proto.game.coach();

      const mine = plain(cue);
      const out = pickCoachHint(recent, seg, mine, t, style);
      expect(out?.text ?? null).toEqual(said);
      expect(mine.n).toEqual(plain(proto.game.cue.n));
      expect(mine.goodAt).toEqual(proto.game.cue.goodAt);
      if (out) { expect(out.key).toEqual(proto.game.cue.key); seen.add(out.key); }
    }
    // alle Arten von Hinweisen kamen vor (sonst prüft der Vergleich zu wenig)
    expect([...seen].sort()).toEqual(["abruptEnd", "dip", "earlyDrop", "good", "jagged", "pHigh", "pLow", "rushed", "sHigh", "sLow", "startSlow", "latePeak", "armsEarly"].sort());
  });
});

describe("Coach-Regeln – Verhalten", () => {
  const plan = makePlan("time", 30, "mod", 50);
  const seg = (k: Segment["kind"]) => plan.segs.find((s) => s.kind === k)!;
  const cue = (): CueState => ({ at: 0, key: null, n: {}, goodAt: 0 });
  const many = (x: Partial<RecentStroke>, n = 5): RecentStroke[] => Array.from({ length: n }, () => ({ pz: "ok", sz: "ok", issues: [], q: 70, rushed: false, ...x }));

  it("höchstens alle 20 s und erst ab 4 Zügen", () => {
    expect(pickCoachHint(many({ pz: "low" }), seg("base"), { ...cue(), at: 50000 }, 69999, "nett")).toBeNull();
    expect(pickCoachHint(many({ pz: "low" }, 3), seg("base"), cue(), 30000, "nett")).toBeNull();
    expect(pickCoachHint(many({ pz: "low" }), seg("base"), cue(), 30000, "nett")?.key).toBe("pLow");
  });
  it("im Warm-up wird nie angetrieben", () => {
    expect(pickCoachHint(many({ pz: "low", sz: "low" }), seg("warm"), cue(), 30000, "drill")).toBeNull();
  });
  it("im Warm-up spricht immer der freundliche Trainer", () => {
    const h = pickCoachHint(many({ sz: "high" }), seg("warm"), cue(), 30000, "drill");
    expect(h?.text).toBe(`Ganz ruhig, kein Stress. Zugrate etwa ${seg("warm").spm}.`);
  });
  it("„mehr Kraft“-Technikhinweise nur, wenn die Leistung nicht reicht", () => {
    expect(pickCoachHint(many({ issues: ["latePeak"] }), seg("base"), cue(), 30000, "nett")).toBeNull();
    const low = many({ issues: ["latePeak"] });
    low[0].pz = low[1].pz = "low";
    expect(pickCoachHint(low, seg("base"), cue(), 30000, "nett")?.key).toBe("latePeak");
    expect(pickCoachHint(many({ issues: ["dip"] }), seg("base"), cue(), 30000, "nett")?.text).toBe(PHRASES.nett.issue("dip")[0]);
  });
  it("Sätze wechseln sich ab", () => {
    const c = cue();
    const a = pickCoachHint(many({ pz: "low" }), seg("base"), c, 30000, "drill")!.text;
    const b = pickCoachHint(many({ pz: "low" }), seg("base"), c, 30000, "drill")!.text;
    expect(a).not.toBe(b);
  });
  it("Lob nur bei durchgehend guter Technik und höchstens alle 2 min", () => {
    const good = many({ q: 90 });
    expect(pickCoachHint(good, seg("base"), cue(), 130000, "nett")?.key).toBe("good");
    expect(pickCoachHint(good, seg("base"), { ...cue(), goodAt: 100000 }, 130000, "nett")).toBeNull();
  });
});
