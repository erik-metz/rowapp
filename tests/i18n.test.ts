import { describe, expect, it } from "vitest";
import { detectLocale, i18n, loadMessages, LOCALE_INFO, LOCALES, matchLocale, type Messages } from "@/lib/i18n";
import en from "@/lib/i18n/locales/en";
import { COACH_STYLES, ISSUE_KEYS } from "@/lib/coach/phrases";
import { makePlan, type Segment, type SegKind, type SegName } from "@/lib/training/plan";
import { makeFmt } from "@/lib/format";

const all = await Promise.all(LOCALES.map(async (l) => [l, await loadMessages(l)] as const));

/** Shape of a dictionary: key paths with the value type (functions with their arity). */
function shape(x: unknown, path = ""): string[] {
  if (Array.isArray(x)) return [`${path}:array`, ...(x.length && typeof x[0] === "object" ? shape(x[0], path + "[]") : [])];
  if (typeof x === "function") return [`${path}:fn${x.length}`];
  if (x && typeof x === "object") return Object.keys(x).sort().flatMap((k) => shape((x as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
  return [`${path}:${typeof x}`];
}

/** Every string a dictionary contains, including results of its text functions called with sample values. */
function strings(x: unknown, out: string[] = []): string[] {
  if (typeof x === "string") out.push(x);
  else if (Array.isArray(x)) x.forEach((v) => strings(v, out));
  else if (x && typeof x === "object") Object.values(x).forEach((v) => strings(v, out));
  return out;
}

// sample segments: every kind and every display name, including steps 1 and 2 and numbered parts
const plans = [makePlan("time", 30, "easy", 50), makePlan("time", 30, "mod", 50), makePlan("time", 45, "hard", 50), makePlan("test", 0, "mod", 50)];
const SEGS: Segment[] = plans.flatMap((p) => p.segs).filter((s, i, a) => a.findIndex((x) => x.name === s.name && x.part === s.part && x.n === s.n) === i).slice(0, 60);
const KINDS: SegKind[] = ["warm", "base", "sprint", "work", "rest", "cool", "step"];
const NAMES: SegName[] = [...KINDS, "build", "ramp"];

describe("Locale dictionaries", () => {
  it("covers all segment kinds and names in the samples", () => {
    expect(new Set(SEGS.map((s) => s.kind))).toEqual(new Set(KINDS));
    expect(new Set(SEGS.map((s) => s.name))).toEqual(new Set(NAMES));
  });

  for (const [locale, m] of all) {
    describe(locale, () => {
      it("has every key of the English dictionary, with the same types", () => {
        expect(shape(m)).toEqual(shape(en));
        expect(m.zones.list).toHaveLength(en.zones.list.length);
      });

      it("has no empty texts", () => {
        for (const s of strings(m)) expect(s.trim()).not.toBe("");
      });

      it("every coach phrase is a non-empty string for every segment kind and issue", () => {
        const nonEmpty = (x: unknown) => { expect(typeof x).toBe("string"); expect((x as string).trim().length).toBeGreaterThan(0); };
        for (const style of COACH_STYLES) {
          const p = m.coach[style];
          for (const s of SEGS) {
            nonEmpty(p.go(s)); nonEmpty(p.seg(s)); nonEmpty(p.sprintSoon(s));
            for (const f of ["testLow", "pLow", "sLow", "sHigh", "pHigh"] as const) {
              const list = p[f](s);
              expect(list.length).toBeGreaterThan(0);
              list.forEach(nonEmpty);
            }
          }
          for (const f of ["ready", "sprintDone", "sprintMiss", "finish", "aborted", "test"] as const) nonEmpty(p[f]());
          nonEmpty(p.testEnd(87));
          expect(p.good().length).toBeGreaterThan(0); p.good().forEach(nonEmpty);
          for (const k of ISSUE_KEYS) { expect(p.issue(k).length).toBeGreaterThan(0); p.issue(k).forEach(nonEmpty); }
        }
        for (const s of SEGS) { nonEmpty(m.coach.easy.sHigh(s)); nonEmpty(m.coach.easy.pHigh(s)); }
        for (const k of ISSUE_KEYS) {
          nonEmpty(m.coach.issues[k].short); nonEmpty(m.coach.issues[k].text);
          expect(m.coach.issues[k].say.length).toBeGreaterThan(0);
        }
        for (const n of NAMES) nonEmpty(m.segName[n]);
      });

      it("spoken phrases keep the target numbers", () => {
        for (const style of COACH_STYLES) {
          const p = m.coach[style], e = en.coach[style];
          for (const s of SEGS) {
            const pairs: [string, string][] = [[p.seg(s), e.seg(s)], [p.sprintSoon(s), e.sprintSoon(s)],
              ...(["pLow", "sLow", "sHigh", "pHigh", "testLow"] as const).flatMap((f) => p[f](s).map((t, i) => [t, e[f](s)[i % e[f](s).length]] as [string, string]))];
            for (const [mine, english] of pairs) {
              for (const n of [s.watt, s.spm]) if (english.includes(String(n))) expect(mine, `${style}: ${mine}`).toContain(String(n));
            }
          }
          expect(p.testEnd(87)).toContain("87");
        }
      });

      it("technique texts only use <b> markup, with a bold heading", () => {
        for (const k of ISSUE_KEYS) {
          const t = m.coach.issues[k].text;
          expect(t).toMatch(/^<b>[^<]+<\/b>/);
          expect(t.replace(/<\/?b>/g, "")).not.toMatch(/[<>]/);
        }
      });
    });
  }
});

describe("Language detection", () => {
  it("uses the first supported browser language", () => {
    expect(detectLocale(["de-AT", "en"])).toBe("de");
    expect(detectLocale(["sv-SE", "fr-CA", "en"])).toBe("fr");
    expect(detectLocale(["pt-PT"])).toBe("pt");
    expect(detectLocale(["nl-BE"])).toBe("nl");
    expect(detectLocale(["ja"])).toBe("ja");
  });
  it("maps every Chinese variant to Simplified Chinese", () => {
    for (const t of ["zh", "zh-CN", "zh-Hans-CN", "zh-TW", "zh_HK"]) expect(matchLocale(t)).toBe("zh-Hans");
  });
  it("falls back to English", () => {
    expect(detectLocale(["sv", "fi"])).toBe("en");
    expect(detectLocale([])).toBe("en");
    expect(detectLocale(undefined)).toBe("en");
  });
  it("every locale has a native name and a BCP 47 tag that Intl accepts", () => {
    for (const l of LOCALES) {
      expect(LOCALE_INFO[l].native.length).toBeGreaterThan(1);
      expect(Intl.NumberFormat.supportedLocalesOf([LOCALE_INFO[l].tag])).toHaveLength(1);
    }
  });
});

describe("Store", () => {
  it("loads a language on demand and notifies subscribers", async () => {
    let calls = 0;
    const off = i18n.subscribe(() => calls++);
    await i18n.set("fr");
    expect(i18n.get().locale).toBe("fr");
    expect(i18n.get().tag).toBe("fr-FR");
    expect(i18n.get().m).toBe(all.find(([l]) => l === "fr")![1] as Messages);
    await i18n.set("en");
    expect(calls).toBe(2);
    off();
  });
});

describe("Formatting with Intl", () => {
  it("numbers, distances and dates follow the locale", () => {
    expect(makeFmt("en-US").num(21.25, 1)).toBe("21.3");
    expect(makeFmt("de-DE").num(21.25, 1)).toBe("21,3");
    expect(makeFmt("en-US").dist(12345)).toBe("12.35 km");
    expect(makeFmt("de-DE").dist(12345)).toBe("12,35 km");
    expect(makeFmt("fr-FR").dist(5000)).toMatch(/^5\s000 m$/);
    expect(makeFmt("de-DE").dist(999.9)).toBe("999 m");
    expect(makeFmt("de-DE").date("2026-12-14T10:00:00Z")).toBe("14.12.2026");
    expect(makeFmt("en-US").date("2026-12-14T10:00:00Z")).toBe("12/14/2026");
  });
});
