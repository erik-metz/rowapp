import { describe, expect, it } from "vitest";
import { applyProfileToSettings } from "@/lib/account/profileSettings";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/training/settings";
import { experienceDefaults } from "@/lib/technique/settings";

const fresh = (): Settings => ({ ...DEFAULT_SETTINGS, technique: { ...DEFAULT_SETTINGS.technique }, device: { ...DEFAULT_SETTINGS.device } });

describe("profile → settings", () => {
  it("copies experience (with technique defaults), machine and heart-rate fields", () => {
    const s = fresh();
    const changed = applyProfileToSettings({ experience: "competitive", device: { type: "air", adjustableStraps: true }, maxHr: 188, birthYear: 1985 }, s);
    expect(changed).toBe(true);
    expect(s.experience).toBe("competitive");
    expect(s.technique).toEqual(experienceDefaults("competitive"));
    expect(s.device).toEqual({ type: "air", straps: true });
    expect(s.hrMax).toBe(188);
    expect(s.birthYear).toBe(1985);
  });

  it("keeps the technique settings when the experience did not change", () => {
    const s = fresh();
    s.experience = "some";
    s.technique = { ...experienceDefaults("some"), on: true };
    expect(applyProfileToSettings({ experience: "some" }, s)).toBe(false);
    expect(s.technique.on).toBe(true);
  });

  it("cleared fields clear the setting, missing fields are left alone", () => {
    const s = fresh();
    s.hrMax = 190; s.birthYear = 1980;
    applyProfileToSettings({ maxHr: null }, s);
    expect(s.hrMax).toBeUndefined();
    expect(s.birthYear).toBe(1980);
    expect(applyProfileToSettings({ name: "A" }, s)).toBe(false);
  });
});

describe("profile → settings: resting heart rate", () => {
  it("copies and clears the resting heart rate", () => {
    const s: Settings = structuredClone(DEFAULT_SETTINGS);
    expect(applyProfileToSettings({ restingHr: 55 }, s)).toBe(true);
    expect(s.hrRest).toBe(55);
    expect(applyProfileToSettings({ restingHr: 55 }, s)).toBe(false);
    expect(applyProfileToSettings({ restingHr: null }, s)).toBe(true);
    expect(s.hrRest).toBeUndefined();
  });
});
