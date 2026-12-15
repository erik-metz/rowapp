import { describe, expect, it } from "vitest";
import { bestRun, type HistoryRun } from "@/lib/training/history";
import { pickBest } from "@/lib/training/best";
import { run } from "./helpers/runs";

/** The selection before it moved to best.ts (prototype/app.js). */
function oldBestRun(key: string, runs: HistoryRun[]) {
  const ok = runs.filter((r) => r.key === key && r.complete && r.track && r.track.length > 2);
  if (!ok.length) return null;
  return ok.sort((a, b) => (key.startsWith("dist") ? a.secs - b.secs : b.dist - a.dist))[0];
}

describe("best run", () => {
  const runs = [
    run({ date: "a", dist: 5000 }),
    run({ date: "b", dist: 5300 }),
    run({ date: "c", dist: 5300 }), // tie: the newer (earlier in the list) wins
    run({ date: "d", dist: 9000, complete: false }),
    run({ date: "e", dist: 9500, track: [[0, 0], [2, 8]] }), // too short for a ghost
    run({ date: "f", key: "dist|2000|mod", secs: 480, dist: 2000 }),
    run({ date: "g", key: "dist|2000|mod", secs: 470, dist: 2000 }),
    run({ date: "h", key: "dist|2000|mod|tech", secs: 400, dist: 2000 }),
  ];

  it("time workouts: longest distance; distance workouts: shortest time", () => {
    expect(bestRun("time|30|mod", runs)?.date).toBe("b");
    expect(bestRun("dist|2000|mod", runs)?.date).toBe("g");
  });

  it("only compares runs with the same key (technique suffix included)", () => {
    expect(bestRun("dist|2000|mod|tech", runs)?.date).toBe("h");
    expect(bestRun("time|45|hard", runs)).toBeNull();
  });

  it("matches the old selection for every key", () => {
    for (const key of ["time|30|mod", "dist|2000|mod", "dist|2000|mod|tech", "test"]) {
      expect(bestRun(key, runs)).toBe(oldBestRun(key, [...runs]));
    }
  });

  it("works on any shape through the view function", () => {
    const rows = [{ k: "x", d: 1 }, { k: "x", d: 3 }];
    expect(pickBest("x", rows, (r) => ({ key: r.k, complete: true, secs: 0, dist: r.d, trackPoints: 5 }))).toBe(rows[1]);
  });
});
