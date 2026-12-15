import { describe, expect, it } from "vitest";
import { importPayload, profilePatch, testPayload, workoutPayload } from "@/lib/account/schemas";
import { parseKey, workoutWrite } from "@/lib/account/workoutRow";
import { runPayload } from "@/lib/account/historyStats";
import { run } from "./helpers/runs";

describe("workout payload", () => {
  it("accepts a stored local run, including runs from before accounts (no id)", () => {
    const p = workoutPayload.parse(runPayload(run()));
    expect(p.id).toBe("local-2026-12-10T18:30:00.000Z-time|30|mod");
  });

  it("keeps unknown fields (heart rate, drills, coach boat …) for the raw JSON", () => {
    const p = workoutPayload.parse({ ...runPayload(run()), coachBoat: { level: 3 }, hrPerStroke: [120, 121] });
    const w = workoutWrite(p, true);
    expect(w.row.raw).toMatchObject({ coachBoat: { level: 3 }, hrPerStroke: [120, 121] });
    expect(w.row.raw).not.toHaveProperty("track");
    expect(w.row.raw).not.toHaveProperty("strokeData");
  });

  it("rejects invalid data", () => {
    const ok = runPayload(run());
    expect(workoutPayload.safeParse({ ...ok, id: "" }).success).toBe(false);
    expect(workoutPayload.safeParse({ ...ok, id: "a/b" }).success).toBe(false);
    expect(workoutPayload.safeParse({ ...ok, secs: -1 }).success).toBe(false);
    expect(workoutPayload.safeParse({ ...ok, dist: "far" }).success).toBe(false);
    expect(workoutPayload.safeParse({ ...ok, track: [[1, 2, 3]] }).success).toBe(false);
    expect(workoutPayload.safeParse({ ...ok, date: "yesterday" }).success).toBe(false);
    expect(workoutPayload.safeParse({ ...ok, key: undefined }).success).toBe(false);
  });

  it("derives the columns from the stroke rows", () => {
    const w = workoutWrite(workoutPayload.parse(runPayload(run())), true);
    expect(w.row).toMatchObject({ status: "finished", mode: "time", amount: 30, intensity: "mod", maxWatts: 42, avgSpm: 22.5, trackPoints: 4, durationS: 1800, distanceM: 5200 });
    expect(w.row.startedAt.toISOString()).toBe("2026-12-10T18:00:00.000Z");
    expect(w.series.t).toEqual([0, 2, 4, 6]);
    expect(w.strokeRows).toHaveLength(3);
  });

  it("a checkpoint is never complete", () => {
    const w = workoutWrite(workoutPayload.parse(runPayload(run())), false);
    expect(w.row).toMatchObject({ status: "active", complete: false, endedAt: null });
  });

  it("parses plan keys with suffixes", () => {
    expect(parseKey("dist|2000|hard|tech")).toEqual({ mode: "dist", amount: 2000, intensity: "hard" });
    expect(parseKey("test")).toEqual({ mode: "test", amount: null, intensity: null });
  });
});

describe("profile patch", () => {
  it("accepts partial updates and null to clear", () => {
    expect(profilePatch.parse({ name: " Erik ", weightKg: 80.5, maxHr: null, experience: "some", device: { type: "water", forceCurve: true } }))
      .toMatchObject({ name: "Erik", weightKg: 80.5, maxHr: null });
    expect(profilePatch.parse({ settings: { ref: 40, newField: { x: 1 } } }).settings).toEqual({ ref: 40, newField: { x: 1 } });
  });
  it("rejects unknown fields, empty names and out-of-range values", () => {
    expect(profilePatch.safeParse({ userId: "x" }).success).toBe(false);
    expect(profilePatch.safeParse({ name: "  " }).success).toBe(false);
    expect(profilePatch.safeParse({ birthYear: 1800 }).success).toBe(false);
    expect(profilePatch.safeParse({ restingHr: 300 }).success).toBe(false);
    expect(profilePatch.safeParse({ experience: "olympic" }).success).toBe(false);
    expect(profilePatch.safeParse({ device: { type: "steam" } }).success).toBe(false);
  });
});

describe("tests and import", () => {
  const t = { date: "2026-12-01T10:00:00.000Z", map: 120, ftp: 90, ref: 85, done: 7, peak: 150, maxSpm: 30 };
  it("accepts a stored step test", () => { expect(testPayload.parse(t)).toMatchObject(t); });
  it("limits the batch size", () => {
    const w = runPayload(run());
    expect(importPayload.safeParse({ workouts: Array(10).fill(w), tests: [t] }).success).toBe(true);
    expect(importPayload.safeParse({ workouts: Array(11).fill(w) }).success).toBe(false);
  });
});
