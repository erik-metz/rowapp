import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, migrateSettings } from "@/lib/training/settings";

describe("Settings – backward compatibility with the prototype", () => {
  it("defaults", () => {
    expect(migrateSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it("migrates the German coach style and metronome values", () => {
    const s = migrateSettings({ coachStyle: "nett", metro: "undzug" } as never);
    expect(s.coachStyle).toBe("friendly");
    expect(s.metro).toBe("andStroke");
    expect(migrateSettings({ coachStyle: "drill", metro: "zug" } as never)).toMatchObject({ coachStyle: "drill", metro: "stroke" });
    expect(migrateSettings({ metro: "click" })).toMatchObject({ metro: "click" });
    expect(migrateSettings({ metro: "off" })).toMatchObject({ metro: "off" });
  });

  it("keeps every other stored value, including prototype voice ids", () => {
    const stored = {
      mode: "dist", amount: 5000, intensity: "hard", ref: 42, refSet: true, voice: false, best: false,
      voiceURI: "piper:edge:drill", voiceChosen: true, voiceGen: 3, rate: 1.15, coachStyle: "drill", metro: "click",
    } as const;
    expect(migrateSettings({ ...stored })).toEqual({ ...DEFAULT_SETTINGS, ...stored });
  });

  it("corrects the old 60 W default only if it was never set on purpose", () => {
    expect(migrateSettings({ ref: 60 }).ref).toBe(35);
    expect(migrateSettings({ ref: 60, refSet: true }).ref).toBe(60);
  });

  it("keeps a valid language and drops an unknown one", () => {
    expect(migrateSettings({ lang: "ja" }).lang).toBe("ja");
    expect(migrateSettings({ lang: "xx" } as never).lang).toBeUndefined();
  });
});
