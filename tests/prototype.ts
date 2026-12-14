/** Lädt prototype/app.js (Referenzstand) in einer Sandbox, um Ergebnisse 1:1 mit den neuen Modulen zu vergleichen. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

export interface Proto {
  [k: string]: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export function loadPrototype(opts: { now?: () => number } = {}): Proto {
  const file = fileURLToPath(new URL("../prototype/app.js", import.meta.url));
  let src = readFileSync(file, "utf8");
  // init() greift aufs DOM zu – in der Sandbox nicht starten
  src = src.replace("if (typeof document !== 'undefined') init();", "");
  src += `\nmodule.exports = { buildPlan, makePlan, makeTestPlan, testSteps, finalizePlan, analyzeCurve, coachDistAt, coachTimeAtDist, segAt,
    speedFromPower, INTENSITY, ZONES, PHRASES, ISSUES, game, dev, settings, voice, forces, ghostDistAt, fmtTime, fmtDist, fmtPace, smooth, resample };`;
  const noop = () => {};
  const ctx: Record<string, unknown> = {
    module: { exports: {} },
    document: { addEventListener: noop },
    window: {},
    navigator: {},
    performance: { now: opts.now ?? (() => 0) },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop,
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: "prototype/app.js" });
  return (ctx.module as { exports: Proto }).exports;
}

/** Deterministischer Zufall (für simulierte Kraftkurven). */
export function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** JSON-Vergleich (Objekte aus der Sandbox haben andere Prototypen). */
export const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x));
