import { describe, expect, it } from "vitest";
import type { CompanionStatus } from "@/lib/ble/heartRate";
import { MAX_GAP_SEC, SelfTest, strokeSummary, TEST_STEPS, type SelfTestDeps, type TestStroke } from "@/lib/selfTest";

const stroke = (power = 100): TestStroke => ({ power, drive: 0.8, recovery: 2.2, joule: power * 3, peak: 500, score: 70, forces: [1, 2, 3] });

/** The world around the test: a clock that `sleep` moves, a heart rate every second, a stroke every three seconds. */
function world(o: { companion?: boolean; hr?: (t: number, w: { rec: boolean; locked: boolean }) => boolean; status?: Partial<CompanionStatus>; recWorks?: boolean; strokes?: boolean; understood?: boolean } = {}) {
  let t = 0, lastSec = 0;
  const w = { rec: false, locked: false }, said: string[] = [], commands: string[] = [], metronome: boolean[] = [];
  const test: SelfTest = new SelfTest({
    now: () => t,
    say: async (k) => { said.push(k); if (k === "lock") w.locked = true; await deps.sleep(4000); },
    ask: async () => o.understood ?? true,
    sleep: async (ms) => {
      t += ms;
      for (; lastSec < Math.floor(t / 1000); lastSec++) {
        if (o.companion !== false && (o.hr?.(lastSec, w) ?? true)) test.heartRate(120);
        if (o.strokes !== false && lastSec % 3 === 0) { test.impulses([20000, 21000]); test.stroke(stroke()); }
      }
    },
    distance: () => t / 500, companion: () => o.companion !== false, hrConnected: () => o.companion !== false,
    status: async () => ({ build: "14", watch: "14", on: true, fg: !w.locked, paired: true, installed: true, bpm: 120, rec: w.rec, mirror: 1, wc: 1, ...o.status }),
    command: async (c) => { commands.push(c); if (o.recWorks !== false) w.rec = c === "start"; },
    metronome: (on) => metronome.push(on),
    onUpdate: () => {},
  } satisfies SelfTestDeps as SelfTestDeps);
  const deps = (test as unknown as { d: SelfTestDeps }).d;
  return { test, said, commands, metronome, state: () => Object.fromEntries(test.results.map((r) => [r.step, r.note ?? r.state])) };
}

describe("Test mode", () => {
  it("everything works: all steps ok, the watch's test workout is started and ended, every step is spoken", async () => {
    const x = world();
    expect(await x.test.run()).toBe(true);
    expect(x.state()).toEqual(Object.fromEntries(TEST_STEPS.map((s) => [s, "ok"])));
    expect(x.commands).toEqual(["start", "end"]);
    expect(x.metronome).toEqual([true, false]);
    expect(x.said).toEqual([...TEST_STEPS, "done"]);
    const hard = x.test.results.at(-1)!;
    expect(hard.strokes).toHaveLength(5);
    expect(hard.impulses!.length).toBeGreaterThan(0);
  });

  it("finds a heart rate that stops when the iPhone is locked", async () => {
    const x = world({ hr: (_t, w) => !w.locked });
    await x.test.run();
    expect(x.state()).toMatchObject({ phone: "ok", lock: "gap", record: "gap" });
    expect(x.test.results.find((r) => r.step === "lock")!.gap).toBeGreaterThan(50);
  });

  it("finds a heart rate that stops only during the workout, and a watch that does not follow", async () => {
    const x = world({ hr: (_t, w) => !w.rec });
    await x.test.run();
    expect(x.state()).toMatchObject({ lock: "ok", record: "gap" });
    expect(x.test.results.find((r) => r.step === "record")!.gap).toBeGreaterThan(MAX_GAP_SEC);
    const y = world({ recWorks: false });
    await y.test.run();
    expect(y.state()).toMatchObject({ record: "notRecording" });
    expect(y.commands).toEqual(["start", "end"]);
  });

  it("names an old app, a rower that sends nothing and a metronome that is too loud", async () => {
    const x = world({ status: { watch: "13" }, strokes: false, understood: false });
    await x.test.run();
    expect(x.state()).toMatchObject({ rower: "noStrokes", phone: "oldApp", voice: "notUnderstood", legs: "noStrokes" });
  });

  it("without the iPhone app its steps are skipped and the rest still runs", async () => {
    const x = world({ companion: false });
    await x.test.run();
    expect(x.state()).toMatchObject({ rower: "ok", phone: "noApp", lock: "skipped", record: "skipped", hard: "ok" });
    expect(x.commands).toEqual([]);
  });

  it("stroke numbers are medians without the first stroke", () => {
    expect(strokeSummary([stroke(10), stroke(100), stroke(110), stroke(120)])).toMatchObject({ n: 4, watt: 110, joule: 330, peak: 500, score: 70 });
  });
});
