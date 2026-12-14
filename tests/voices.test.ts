import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseVoice, preferredVoice, voiceGroups, voiceLabel, type ServerVoice } from "@/lib/audio/voices";
import { AZURE_VOICES, clipHash, listVoices, ratePercent, ssml, synthesize, voiceLocale } from "@/lib/server/tts";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/training/settings";
import { LOCALES } from "@/lib/i18n";
import de from "@/lib/i18n/locales/de";
import en from "@/lib/i18n/locales/en";

const P = (id: string) => "piper:" + id;
const azure = (lang: string): ServerVoice[] => Object.entries(AZURE_VOICES).filter(([, v]) => v.lang === lang)
  .map(([id, v]) => ({ id, name: v.name, group: "online", lang: v.lang, gender: v.gender, trait: v.trait, drill: v.drill }));
const values = (vs: ServerVoice[]) => vs.map((v) => P(v.id));

describe("Azure voices", () => {
  it("2–4 voices plus a drill variant for every language", () => {
    for (const l of LOCALES) {
      const vs = Object.values(AZURE_VOICES).filter((v) => v.lang === l);
      expect(vs.filter((v) => !v.drill).length, l).toBeGreaterThanOrEqual(2);
      expect(vs.filter((v) => v.drill).length, l).toBeGreaterThanOrEqual(1);
      for (const v of vs.filter((x) => x.drill)) {
        expect(v.pitch.startsWith("-")).toBe(true);
        expect(v.boost).toBeGreaterThan(0);
      }
    }
  });
  it("keeps the prototype's German ids and settings", () => {
    expect(AZURE_VOICES["edge:florian"]).toMatchObject({ lang: "de", voice: "de-DE-FlorianMultilingualNeural", pitch: "+0Hz", volume: "+0%", boost: 0 });
    expect(AZURE_VOICES["edge:drill"]).toMatchObject({ lang: "de", voice: "de-DE-ConradNeural", pitch: "-12Hz", volume: "+30%", boost: 12 });
    expect(AZURE_VOICES["edge:drill2"]).toMatchObject({ voice: "de-DE-KillianNeural", pitch: "-6Hz", volume: "+30%", boost: 15 });
    for (const id of ["edge:florian", "edge:seraphina", "edge:conrad", "edge:katja", "edge:killian", "edge:amala", "edge:drill", "edge:drill2"]) expect(AZURE_VOICES[id]).toBeDefined();
  });
  it("SSML uses the voice's own language; the cache key includes the voice", () => {
    expect(ssml("edge:florian", 0, "Zug!")).toContain('xml:lang="de-DE"');
    expect(ssml("en:ryan", 0, "Drive!")).toContain('xml:lang="en-GB"');
    expect(ssml("zh-Hans:yunxi", 0, "划！")).toContain('xml:lang="zh-CN"');
    expect(ssml("en:andrew", 0, "a < b & \"c\"")).toContain("a &lt; b &amp; &quot;c&quot;");
    expect(voiceLocale("pt-BR-AntonioNeural")).toBe("pt-BR");
    expect(clipHash("en:drill", 12, "Go!")).not.toBe(clipHash("es:drill", 12, "Go!"));
    expect(ratePercent("edge:drill", 1.15)).toBe(15 + 12);
  });
});

describe("Voice list per language", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("Azure: only the voices of the requested language", async () => {
    vi.stubEnv("AZURE_SPEECH_KEY", "k"); vi.stubEnv("AZURE_SPEECH_REGION", "westeurope");
    const list = await listVoices("es");
    expect(list.length).toBeGreaterThan(2);
    expect(list.every((v) => v.lang === "es" && v.group === "online")).toBe(true);
    expect((await listVoices(null)).length).toBe(Object.keys(AZURE_VOICES).length);
    expect(await synthesize("edge:florian", "Hallo", 1, "en")).toEqual({ error: 400, message: "voice does not match language" });
  });

  it("the local Python server is German only", async () => {
    vi.stubEnv("AZURE_SPEECH_KEY", ""); vi.stubEnv("TTS_LOCAL_URL", "http://localhost:9");
    const fetchMock = vi.fn(async () => Response.json([{ id: "de_DE-thorsten-high", name: "Thorsten (männlich)", group: "lokal" }, { id: "edge:florian", name: "Florian", group: "online" }]));
    vi.stubGlobal("fetch", fetchMock);
    expect(await listVoices("en")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await listVoices("de")).toEqual([
      { id: "de_DE-thorsten-high", name: "Thorsten (männlich)", group: "local", lang: "de" },
      { id: "edge:florian", name: "Florian", group: "online", lang: "de" },
    ]);
    expect(await synthesize("de_DE-thorsten-high", "Hello", 1, "en")).toMatchObject({ error: 400 });
  });

  it("no server voices without Azure or local server", async () => {
    vi.stubEnv("AZURE_SPEECH_KEY", ""); vi.stubEnv("TTS_LOCAL_URL", "");
    expect(await listVoices("de")).toEqual([]);
  });
});

describe("Voice picker", () => {
  const settings = (x: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...x });

  it("labels Azure voices in the UI language, local voices as sent", () => {
    const [florian] = azure("de");
    expect(voiceLabel(florian, de)).toBe("Florian (männlich, sehr natürlich)");
    expect(voiceLabel(florian, en)).toBe("Florian (male, very natural)");
    expect(voiceLabel(azure("de").find((v) => v.id === "edge:drill")!, de)).toBe("Drill-Instructor (Conrad, tief & laut)");
    expect(voiceLabel({ id: "de_DE-ramona-low", name: "Ramona (weiblich)", group: "local" }, en)).toBe("Ramona (weiblich)");
  });

  it("groups: online, local, browser – translated", () => {
    const g = voiceGroups([...azure("en"), { id: "x", name: "X", group: "lokal" }], [{ voiceURI: "b", name: "Samantha (Enhanced)" }], en);
    expect(g.map((x) => x.label)).toEqual([en.voices.online, en.voices.local, en.voices.browser]);
    expect(g[2].options).toEqual([{ value: "b", label: "Samantha" }]);
    expect(voiceGroups([], [], de)).toEqual([{ label: "", options: [{ value: "", label: "Standardstimme" }] }]);
  });

  it("default voice: German as in the prototype, otherwise the first (drill) voice of the language", () => {
    const deVals = values(azure("de"));
    expect(preferredVoice(deVals, "friendly", azure("de"))).toBe("piper:edge:florian");
    expect(preferredVoice(deVals, "drill", azure("de"))).toBe("piper:edge:drill");
    expect(preferredVoice([P("de_DE-thorsten-high"), P("de_DE-thorsten_emotional-medium#angry")], "drill")).toBe(P("de_DE-thorsten_emotional-medium#angry"));
    for (const l of LOCALES.filter((x) => x !== "de")) {
      const vs = azure(l);
      expect(preferredVoice(values(vs), "friendly", vs)).toBe(P(vs[0].id));
      expect(preferredVoice(values(vs), "drill", vs)).toBe(P(`${l}:drill`));
    }
    expect(preferredVoice(["b1", "b2"], "drill", [])).toBe("b1");
  });

  it("switching the language picks a suitable voice and restores the one chosen before", () => {
    const s = settings({ voiceURI: P("edge:katja"), voiceChosen: true, voiceGen: 3 });
    // German: the stored choice stays
    expect(chooseVoice(values(azure("de")), true, s, "de", azure("de"))).toEqual({ value: P("edge:katja"), changed: true });
    // English: Katja is not available → English default
    expect(chooseVoice(values(azure("en")), true, s, "en", azure("en")).value).toBe(P("en:andrew"));
    // the user picks an English voice …
    s.voiceURI = P("en:sonia"); s.voiceByLang = { de: P("edge:katja"), en: P("en:sonia") };
    // … and back in German, Katja comes back
    expect(chooseVoice(values(azure("de")), true, s, "de", azure("de")).value).toBe(P("edge:katja"));
    expect(chooseVoice(values(azure("en")), true, s, "en", azure("en")).value).toBe(P("en:sonia"));
  });

  it("before the server voices are loaded nothing changes", () => {
    const s = settings({ voiceURI: P("edge:katja") });
    expect(chooseVoice(["b"], false, s, "de")).toEqual({ value: null, changed: false });
    expect(s.voiceURI).toBe(P("edge:katja"));
  });

  it("one-time switch to the natural voices (prototype voiceGen)", () => {
    const s = settings({ voiceURI: P("de_DE-thorsten-high"), voiceChosen: true });
    expect(chooseVoice([...values(azure("de")), P("de_DE-thorsten-high")], true, s, "de", azure("de")).value).toBe(P("edge:florian"));
    expect(s.voiceGen).toBe(3);
  });
});
