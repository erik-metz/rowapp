import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { voice } from "@/lib/audio/voice";

/** A fake browser speech engine: records what is spoken; `hang` = Chrome's stuck state (speaking stays true, no events). */
class FakeUtterance {
  rate = 1; volume = 1; lang = ""; voice: unknown = null;
  onstart: (() => void) | null = null; onend: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null;
  constructor(public text: string) {}
}

describe("browser voice", () => {
  let clock = 0;
  const engine = { spoken: [] as FakeUtterance[], cancels: 0, hang: false };
  beforeEach(() => {
    vi.useFakeTimers(); clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    engine.spoken = []; engine.cancels = 0; engine.hang = false;
    const synth = {
      speaking: false, pending: false, paused: false,
      speak(u: FakeUtterance) { engine.spoken.push(u); this.speaking = true; if (!engine.hang) u.onstart?.(); },
      cancel() { engine.cancels++; if (!engine.hang) this.speaking = false; },
      resume() {}, getVoices: () => [],
    };
    vi.stubGlobal("window", { speechSynthesis: synth });
    vi.stubGlobal("speechSynthesis", synth);
    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("navigator", { sendBeacon: () => true, userAgent: "test" });
    Object.assign(voice, { on: true, uri: "Anna", cur: null, busyUntil: 0, cancelAt: -Infinity, beatActive: false, beatWord: null, pending: false, src: null });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const tick = (ms: number) => { clock += ms; vi.advanceTimersByTime(ms); };

  it("waits a moment after cancelling before speaking the next announcement", () => {
    voice.say("Warm-up.");
    expect(engine.spoken.map((u) => u.text)).toEqual(["Warm-up."]);
    voice.say("Step 1.");
    expect(engine.cancels).toBe(1);
    expect(engine.spoken).toHaveLength(1);
    tick(100);
    expect(engine.spoken.map((u) => u.text)).toEqual(["Warm-up.", "Step 1."]);
  });

  it("a stuck engine (speaking stays true) does not block hints for ever", () => {
    engine.hang = true;
    voice.say("Warm-up.");
    expect(voice.speaking()).toBe(true);
    // the utterance never starts: it is given up and reported
    tick(3000);
    expect(voice.speaking()).toBe(false);
    expect(engine.cancels).toBe(1);
    expect(voice.hint("Longer strokes.")).toBe(true);
  });

  it("an utterance without an end event counts as finished after its estimated length", () => {
    voice.say("Hello");
    expect(voice.speaking()).toBe(true);
    tick(4000); // started, but no end event
    expect(voice.speaking()).toBe(false);
  });

  it("metronome words do not count as the coach speaking and free themselves without an end event", () => {
    expect(voice.beat("Drive", 1)).toBe(true);
    expect(voice.beatActive).toBe(true);
    expect(voice.speaking()).toBe(false);
    tick(1600);
    expect(voice.beatActive).toBe(false);
  });
});
