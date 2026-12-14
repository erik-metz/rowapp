/** Loads prototype/app.js (reference implementation) in a sandbox to compare results 1:1 with the new modules. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

export interface Proto {
  [k: string]: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export function loadPrototype(opts: { now?: () => number } = {}): Proto {
  const file = fileURLToPath(new URL("../prototype/app.js", import.meta.url));
  let src = readFileSync(file, "utf8");
  // init() touches the DOM – do not run it in the sandbox
  src = src.replace("if (typeof document !== 'undefined') init();", "");
  src += `\nmodule.exports = { buildPlan, makePlan, makeTestPlan, testSteps, finalizePlan, analyzeCurve, coachDistAt, coachTimeAtDist, segAt,
    speedFromPower, INTENSITY, ZONES, PHRASES, ISSUES, GOOD_SAY, KIND_NAME, DRILL_ISSUES, game, dev, settings, voice, forces, ghostDistAt, fmtTime, fmtDist, fmtPace, smooth, resample };`;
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

/** Deterministic random numbers (for simulated force curves). */
export function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** JSON comparison (objects from the sandbox have different prototypes). */

export const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x));
