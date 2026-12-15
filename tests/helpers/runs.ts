import type { HistoryRun } from "@/lib/training/history";

/** A local run like the ones in `ruderspiel.history`. */
export function run(over: Partial<HistoryRun> = {}): HistoryRun {
  return {
    date: "2026-12-10T18:30:00.000Z", key: "time|30|mod", label: "30 min · Moderate", complete: true, secs: 1800, dist: 5200,
    avgP: 40, score: 900, quality: 71, inZone: 80, strokes: 3, kcal: 230,
    track: [[0, 0], [2, 7], [4, 15], [6, 22]],
    strokeData: [
      [1.2, 38, 22.5, 70, 0.9, 1.8, "warm", Array.from({ length: 24 }, (_, i) => Math.round(100 * Math.sin((Math.PI * i) / 23))), []],
      [3.9, 42, 23, 85, 0.9, 1.7, "base", Array.from({ length: 24 }, (_, i) => Math.round(120 * Math.sin((Math.PI * i) / 23))), []],
      [6.5, 40, 22, 55, 0.9, 1.6, "base", null, ["rushed"]],
    ],
    ...over,
  };
}
