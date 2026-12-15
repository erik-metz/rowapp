import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { metro, nextLead, SPEECH_LEAD_RANGE, SPEECH_LEAD_START } from "@/lib/audio/metronome";
import { voice } from "@/lib/audio/voice";

describe("metronome speech latency", () => {
  it("moves towards the measured latency and clamps outliers", () => {
    expect(nextLead(SPEECH_LEAD_START, 0.25)).toBeCloseTo(0.18);
    expect(nextLead(0.2, 5)).toBeCloseTo(0.2 * 0.7 + SPEECH_LEAD_RANGE[1] * 0.3);
    expect(nextLead(0.2, -1)).toBeCloseTo(0.2 * 0.7 + SPEECH_LEAD_RANGE[0] * 0.3);
  });
});

describe("metronome with a browser voice", () => {
  const said: [string, number][] = [];
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { speechSynthesis: {} });
    vi.stubGlobal("speechSynthesis", { speaking: false });
    vi.spyOn(voice, "beat").mockImplementation((text: string, volume: number) => { said.push([text, volume]); return true; });
    said.length = 0;
    voice.uri = "Samantha"; // a browser voice, not "piper:…"
    voice.beatActive = false;
    metro.ctx = { currentTime: 10 } as AudioContext;
    metro.buf = {};
    metro.speechLead = 0.2;
    metro.source = { running: () => true, spm: () => 20, words: () => ({ stroke: "Drive!", and: "and" }) };
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); metro.ctx = null; });

  it("speaks the words (not a click), started early by the latency", () => {
    metro.mode = "andStroke";
    metro.play("stroke", 10.5);
    vi.advanceTimersByTime(299);
    expect(said).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(said).toEqual([["Drive!", 1]]);
    metro.play("and", 10.5);
    vi.advanceTimersByTime(300);
    expect(said[1]).toEqual(["and", 0.6]);
  });

  it("click mode and server voices do not use browser speech", () => {
    metro.mode = "click";
    expect(metro.browserWords()).toBe(false);
    metro.mode = "stroke";
    voice.uri = "piper:azure:de-DE-ConradNeural";
    expect(metro.browserWords()).toBe(false);
    voice.uri = "Samantha";
    expect(metro.browserWords()).toBe(true);
  });
});
