/** Metronome (stroke beat) through the shared audio context. With a server voice the words are pre-loaded clips
 *  (as in prototype/app.js); with a browser voice they are spoken by the browser, started early by the measured
 *  speech latency so they still land on the beat. Without speech the beat is a click. */
import { sound } from './sound';
import { SERVER_PREFIX, ttsUrl, voice } from './voice';

/** `stroke` = a spoken word at the catch, `andStroke` = "and – stroke!". The prototype stored `zug`/`undzug`; `loadSettings` migrates them. */
export type MetroMode = 'off' | 'click' | 'stroke' | 'andStroke';
/** Order of the modes (picker and the M key). */
export const METRO_MODES: MetroMode[] = ['off', 'click', 'stroke', 'andStroke'];
export type Beat = 'stroke' | 'and';

/** Browser speech latency: starting guess and limits (s). */
export const SPEECH_LEAD_START = 0.15;
export const SPEECH_LEAD_RANGE: [number, number] = [0.02, 0.6];
/** Smooth a new latency measurement into the lead (outliers are clamped). */
export function nextLead(lead: number, measured: number): number {
  const m = Math.min(SPEECH_LEAD_RANGE[1], Math.max(SPEECH_LEAD_RANGE[0], measured));
  return lead * 0.7 + m * 0.3;
}

/** Loudness of the beat, and while the coach speaks (about −24 dB): the instructions must stay easy to follow. */
export const METRO_GAIN = 0.9;
export const METRO_DUCKED = 0.055;
/** Time constants (s) of the change: down almost at once, back up softly. */
const DUCK_DOWN = 0.03, DUCK_UP = 0.25;

interface Clip { b: AudioBuffer; off: number }
/** What the beat needs to know: is the workout running, what is the target rate, and which words to speak? */
export interface MetroSource { running(): boolean; spm(): number; words(): Record<Beat, string> }

export const metro = {
  ctx: null as AudioContext | null,
  buf: {} as Partial<Record<Beat, Clip>>,
  timer: null as ReturnType<typeof setInterval> | null,
  nextT: 0,
  mode: 'off' as MetroMode,
  gain: null as GainNode | null,
  /** turned down because the coach is speaking */
  ducked: false,
  loadedFor: '',
  beats: [] as { t: number; period: number }[],
  source: { running: () => false, spm: () => 20, words: () => ({ stroke: 'Drive.', and: 'and' }) } as MetroSource,
  async init(mode: MetroMode) {
    this.mode = mode;
    try {
      this.ctx = sound.get();
      await this.ctx.resume();
      if (!this.gain) { this.gain = this.ctx.createGain(); this.gain.gain.value = METRO_GAIN; this.ducked = false; this.gain.connect(this.ctx.destination); }
      const words = this.source.words(), id = voice.uri! + voice.rate + words.stroke + words.and;
      if (mode !== 'off' && mode !== 'click' && voice.isServer() && this.loadedFor !== id) {
        this.buf = {};
        for (const k of ['stroke', 'and'] as const) this.buf[k] = await this.load(words[k]);
        this.loadedFor = id;
      }
    } catch (e) { console.warn('Metronome without sound', e); }
  },
  async load(text: string): Promise<Clip> {
    const url = ttsUrl(voice.uri!.slice(SERVER_PREFIX.length), Math.max(1.15, voice.rate), text);
    const data = await (await fetch(url)).arrayBuffer();
    const b = await this.ctx!.decodeAudioData(data);
    // skip leading silence so the word lands exactly on the beat
    const ch = b.getChannelData(0); let i = 0; while (i < ch.length && Math.abs(ch[i]) < 0.02) i++;
    return { b, off: i / b.sampleRate };
  },
  /** browser speech: seconds between speak() and the sound starting (measured, smoothed) */
  speechLead: SPEECH_LEAD_START,
  /** Words spoken by the browser voice? (spoken mode, no server clips) */
  browserWords() {
    return (this.mode === 'stroke' || this.mode === 'andStroke') && !voice.isServer() && typeof window !== 'undefined' && 'speechSynthesis' in window;
  },
  /** Speak a beat word with the browser voice so it starts at `when` (audio-context time). */
  speakAt(kind: Beat, when: number) {
    const c = this.ctx!, word = this.source.words()[kind];
    const delay = Math.max(0, (when - c.currentTime - this.speechLead) * 1000);
    setTimeout(() => {
      if (voice.speaking() || voice.beatActive) return; // the coach is talking, or the last word is not finished
      const at = performance.now();
      voice.beat(word, kind === 'and' ? 0.6 : 1, () => {
        this.speechLead = nextLead(this.speechLead, (performance.now() - at) / 1000);
      });
    }, delay);
  },
  play(kind: Beat, when: number) {
    const c = this.ctx; if (!c || this.mode === 'off') return;
    const clip = this.buf[kind];
    if (!clip && this.browserWords() && !voice.speaking()) { this.speakAt(kind, when); return; }
    const useVoice = clip && (this.mode === 'stroke' || this.mode === 'andStroke') && !voice.speaking();
    if (useVoice) {
      const src = c.createBufferSource(); src.buffer = clip.b;
      const g = c.createGain(); g.gain.value = kind === 'and' ? 0.55 : 1; src.connect(g); g.connect(this.gain!);
      src.start(when, clip.off);
    } else if (kind === 'stroke' || this.mode === 'click') {
      // short wood click (accented = stroke, soft = and)
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = kind === 'stroke' ? 1250 : 800; o.type = 'triangle';
      const v = kind === 'stroke' ? 0.5 : 0.22;
      g.gain.setValueAtTime(v, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
      o.connect(g); g.connect(this.gain!); o.start(when); o.stop(when + 0.1);
    }
  },
  start() {
    if (this.timer) clearInterval(this.timer);
    if (!this.ctx) return; // also runs when off – then only as the beat for the pacer display
    this.nextT = 0; this.beats = [];
    this.timer = setInterval(() => this.schedule(), 25);
  },
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.beats = []; },
  /** Where in the stroke cycle the beat is (0 = catch, 1 = next catch) – in sync with the audible sound. */
  phase(): { p: number; period: number; n: number } | null {
    const c = this.ctx; if (!c || !this.beats.length) return null;
    const lat = (c.outputLatency || 0) + (c.baseLatency || 0), nowT = c.currentTime - lat;
    let b: { t: number; period: number } | null = null;
    for (const x of this.beats) if (x.t <= nowT) b = x;
    if (!b) return null;
    return { p: Math.min(0.999, (nowT - b.t) / b.period), period: b.period, n: Math.round(b.t / b.period) };
  },
  /** Turn the beat down while the coach speaks; also affects beats that are already scheduled. */
  duck() {
    const on = voice.speaking();
    if (!this.gain || on === this.ducked) return;
    this.ducked = on;
    this.gain.gain.setTargetAtTime(on ? METRO_DUCKED : METRO_GAIN, this.ctx!.currentTime, on ? DUCK_DOWN : DUCK_UP);
  },
  schedule() {
    const c = this.ctx!;
    this.duck();
    if (!this.source.running()) { this.nextT = 0; this.beats = []; return; }
    const spm = this.source.spm(), period = 60 / spm;
    if (!this.nextT || this.nextT < c.currentTime - period) this.nextT = c.currentTime + 0.15 + (this.browserWords() ? this.speechLead : 0);
    // browser speech needs a longer look-ahead (it is started early by its latency)
    const ahead = this.browserWords() ? 0.12 + this.speechLead : 0.12;
    while (this.nextT < c.currentTime + ahead) {
      this.play('stroke', this.nextT);
      this.beats.push({ t: this.nextT, period }); if (this.beats.length > 4) this.beats.shift();
      if (this.mode !== 'stroke') this.play('and', this.nextT + period * 0.62); // before the next catch
      this.nextT += period;
    }
  },
};
