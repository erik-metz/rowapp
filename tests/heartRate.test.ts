import { describe, expect, it } from "vitest";
import { currentHr, HR_STALE_MS, hrIn, hrSim, parseHeartRate, type HrState } from "@/lib/ble/heartRate";
import {
  estimateMaxHr, hrSummary, hrZone, hrZoneRange, maxHrFrom, runHr, strokeRowHr, validBirthYear, validMaxHr,
} from "@/lib/training/heartRate";
import { bestRun, type HistoryRun } from "@/lib/training/history";
import { migrateSettings } from "@/lib/training/settings";
import { createGameState, type StrokeLogEntry } from "@/lib/training/game";
import { makePlan } from "@/lib/training/plan";
import { summarize } from "@/lib/training/result";
import { makeFmt } from "@/lib/format";
import en from "@/lib/i18n/locales/en";

const dv = (bytes: number[]) => new DataView(new Uint8Array(bytes).buffer);

describe("Heart Rate Measurement parser (0x2A37)", () => {
  it("8-bit value without other fields", () => {
    expect(parseHeartRate(dv([0x00, 72]))).toEqual({ bpm: 72, contact: null, energy: null, rr: [] });
  });

  it("16-bit value (little endian)", () => {
    expect(parseHeartRate(dv([0x01, 0x2c, 0x01])).bpm).toBe(300);
    expect(parseHeartRate(dv([0x01, 142, 0])).bpm).toBe(142);
  });

  it("sensor contact flags", () => {
    expect(parseHeartRate(dv([0x06, 80])).contact).toBe(true); // supported + detected
    expect(parseHeartRate(dv([0x04, 80])).contact).toBe(false); // supported, not detected
    expect(parseHeartRate(dv([0x02, 80])).contact).toBe(null); // not supported
  });

  it("energy expended and RR intervals (1/1024 s → ms)", () => {
    // flags: 8-bit, contact, energy, RR; bpm 64; energy 0x0102; RR 1024 and 512
    const m = parseHeartRate(dv([0x1e, 64, 0x02, 0x01, 0x00, 0x04, 0x00, 0x02]));
    expect(m).toEqual({ bpm: 64, contact: true, energy: 258, rr: [1000, 500] });
  });

  it("RR intervals after a 16-bit value without energy", () => {
    const m = parseHeartRate(dv([0x11, 150, 0, 0x99, 0x01]));
    expect(m.bpm).toBe(150);
    expect(m.rr).toEqual([399]); // 409 / 1024 s
  });

  it("ignores a dangling odd byte at the end", () => {
    expect(parseHeartRate(dv([0x10, 60, 0x00, 0x04, 0x07])).rr).toEqual([1000]);
  });
});

describe("Heart-rate state", () => {
  const fresh = (): HrState => ({ source: "ble", connected: true, bpm: 0, at: 0, rr: [] });

  it("stores valid readings and keeps the last 60 RR intervals", () => {
    const s = fresh();
    hrIn({ bpm: 120, contact: true, energy: null, rr: [500] }, s, 1000);
    expect(currentHr(s, 2000)).toBe(120);
    for (let i = 0; i < 70; i++) hrIn({ bpm: 120, contact: true, energy: null, rr: [i] }, s, 1000);
    expect(s.rr).toHaveLength(60);
    expect(s.rr[59]).toBe(69);
  });

  it("ignores readings without skin contact or with 0 bpm", () => {
    const s = fresh();
    hrIn({ bpm: 100, contact: true, energy: null, rr: [] }, s, 1000);
    hrIn({ bpm: 0, contact: null, energy: null, rr: [] }, s, 1500);
    hrIn({ bpm: 55, contact: false, energy: null, rr: [] }, s, 1600);
    expect(s.bpm).toBe(100);
    expect(s.at).toBe(1000);
  });

  it("no heart rate when stale or disconnected", () => {
    const s = fresh();
    expect(currentHr(s, 0)).toBeNull();
    hrIn({ bpm: 100, contact: null, energy: null, rr: [] }, s, 1000);
    expect(currentHr(s, 1000 + HR_STALE_MS)).toBeNull();
    s.connected = false;
    expect(currentHr(s, 1500)).toBeNull();
  });

  it("simulated heart rate rises with the load and stays plausible", () => {
    expect(hrSim.target(0)).toBeLessThan(hrSim.target(0.7));
    expect(hrSim.target(1)).toBeLessThan(hrSim.target(2));
    expect(hrSim.target(5)).toBeLessThanOrEqual(186);
  });
});

describe("Heart-rate zones", () => {
  it("maximum heart rate estimate 208 − 0.7 × age", () => {
    expect(estimateMaxHr(1980, 2026)).toBe(176); // 208 − 32.2
    expect(estimateMaxHr(2000, 2026)).toBe(190); // 208 − 18.2
  });

  it("value set by hand wins over the estimate, nothing set → null", () => {
    expect(maxHrFrom({ hrMax: 181, birthYear: 1980 }, 2026)).toEqual({ value: 181, source: "set" });
    expect(maxHrFrom({ birthYear: 1980 }, 2026)).toEqual({ value: 176, source: "estimated" });
    expect(maxHrFrom({}, 2026)).toBeNull();
    expect(maxHrFrom({ hrMax: 80, birthYear: 3000 }, 2026)).toBeNull();
  });

  it("validates inputs", () => {
    expect(validMaxHr(120)).toBe(true); expect(validMaxHr(231)).toBe(false); expect(validMaxHr(NaN)).toBe(false);
    expect(validBirthYear(1975, 2026)).toBe(true); expect(validBirthYear(1919, 2026)).toBe(false);
    expect(validBirthYear(2024, 2026)).toBe(false); expect(validBirthYear(1975.5, 2026)).toBe(false);
  });

  it("zone boundaries in % of the maximum", () => {
    const max = 200;
    expect(hrZone(99, max)).toBe(0);
    expect(hrZone(100, max)).toBe(1);
    expect(hrZone(119, max)).toBe(1);
    expect(hrZone(120, max)).toBe(2);
    expect(hrZone(140, max)).toBe(3);
    expect(hrZone(160, max)).toBe(4);
    expect(hrZone(180, max)).toBe(5);
    expect(hrZone(215, max)).toBe(5);
    expect(hrZone(0, max)).toBe(0);
    expect(hrZone(150, 0)).toBe(0);
    expect(hrZoneRange(3, 180)).toEqual([126, 144]);
  });

  it("average and maximum skip strokes without heart rate", () => {
    expect(hrSummary([120, null, 130, undefined, 141])).toEqual({ avg: 130, max: 141 });
    expect(hrSummary([null, null])).toBeNull();
    expect(hrSummary([])).toBeNull();
  });
});

describe("History – backward compatible", () => {
  const base: HistoryRun = {
    date: "2026-01-01T10:00:00Z", key: "time30mod", label: "30 min", complete: true, secs: 1800, dist: 5000, avgP: 35,
    score: 1000, quality: 70, inZone: 80, strokes: 3, kcal: 200, track: [[0, 0], [2, 5], [4, 10]],
  };
  // rows saved before heart rate existed end after the issues (9 values)
  const oldRows = [[1, 30, 20, 70, 0.8, 2, "base", null, null], [4, 31, 20, 71, 0.8, 2, "base", null, null]];

  it("old entries have no heart rate", () => {
    expect(runHr(base)).toBeNull();
    expect(runHr({ ...base, strokeData: oldRows })).toBeNull();
    expect(oldRows.map(strokeRowHr)).toEqual([null, null]);
  });

  it("new entries carry average/max and a heart rate per stroke", () => {
    const rows = [[...oldRows[0], 120], [...oldRows[1], null], [...oldRows[1], 140]];
    expect(rows.map(strokeRowHr)).toEqual([120, null, 140]);
    expect(runHr({ ...base, strokeData: rows })).toEqual({ avg: 130, max: 140 });
    expect(runHr({ ...base, avgHr: 128, maxHr: 150 })).toEqual({ avg: 128, max: 150 });
  });

  it("old and new entries mix in the ghost-boat lookup", () => {
    const runs = [{ ...base, dist: 4000 }, { ...base, dist: 5200, avgHr: 130, maxHr: 160 }];
    expect(bestRun("time30mod", runs)!.dist).toBe(5200);
  });

  it("settings without heart-rate fields still load, new fields are kept", () => {
    expect(migrateSettings({}).hrMax).toBeUndefined();
    expect(migrateSettings({ hrMax: 182, birthYear: 1980 })).toMatchObject({ hrMax: 182, birthYear: 1980 });
  });
});

describe("Result – heart-rate cards", () => {
  function state(hrs: (number | null)[]) {
    const g = createGameState();
    g.plan = makePlan("time", 5, "mod", 40);
    g.segStats = g.plan.segs.map(() => ({ strokes: 0, inZone: 0, pSum: 0, spmSum: 0, powerOk: 0 }));
    g.elapsed = 20; // under 30 s: not saved to the history
    g.strokeLog = hrs.map((hr, i): StrokeLogEntry => ({ t: i * 3, p: 40, spm: 20, q: null, inZone: true, dr: 0.8, rc: 2, seg: "warm", c: null, is: null, hr }));
    return g;
  }
  const labels = (hrs: (number | null)[]) => summarize(state(hrs), [], false, 40, en, makeFmt("en-US")).cards;

  it("shows average and peak heart rate when strokes have one", () => {
    const cards = labels([null, 120, 131, 142]);
    expect(cards).toContainEqual(["Avg heart rate", "131 bpm"]);
    expect(cards).toContainEqual(["Peak heart rate", "142 bpm"]);
  });

  it("no heart-rate cards without a strap", () => {
    expect(labels([null, null]).map(([l]) => l)).not.toContain("Avg heart rate");
  });
});

describe("Heart-rate zones from the reserve (Karvonen)", () => {
  it("uses the resting heart rate when it is known", () => {
    // maximum 183, resting 55: zone 1 = 119–132 instead of 92–110
    expect(hrZoneRange(1, 183, 55)).toEqual([119, 132]);
    expect(hrZone(105, 183)).toBe(1);
    expect(hrZone(105, 183, 55)).toBe(0);
    expect(hrZone(140, 183, 55)).toBe(2);
    expect(hrZone(200, 183, 55)).toBe(5);
  });
  it("takes the resting heart rate from the settings, only when plausible", () => {
    expect(maxHrFrom({ birthYear: 1990, hrRest: 55 }, 2026)).toEqual({ value: 183, source: "estimated", rest: 55 });
    expect(maxHrFrom({ hrMax: 150, hrRest: 140 }, 2026)).toEqual({ value: 150, source: "set" });
    expect(maxHrFrom({ hrRest: 55 }, 2026)).toBeNull();
  });
});

describe("Heart-rate ring range", () => {
  it("starts near the resting heart rate, so the warm-up already fills it", async () => {
    const { ringStart } = await import("@/lib/ui/heartRing");
    const { hrFraction } = await import("@/lib/training/heartRate");
    // rest 55, max 183: the ring starts at 10 % of the reserve (≈ 68 bpm), zone 1 at 119 bpm
    expect(55 + (183 - 55) * ringStart(183, 55)).toBeCloseTo(67.8, 1);
    expect(hrFraction(100, 183, 55)).toBeGreaterThan(ringStart(183, 55));
    // without a resting heart rate: 40 % of the maximum (≈ 73 bpm)
    expect(183 * ringStart(183, null)).toBeCloseTo(73.2, 1);
  });
});
