/** Speech output: server voices via /api/tts (Azure or the local Piper/edge server), otherwise the browser voice.
 *  Playback always goes through the shared Web Audio context. Behaviour unchanged from prototype/app.js. */
import { now } from '../format';
import { matchLocale, type Locale } from '../i18n/locales';
import { sound } from './sound';

export type VoiceState = 'loading' | 'playing' | 'ended' | 'error';

/** Stored voice ids: 'piper:<id>' = server voice (prefix kept from the prototype), otherwise a browser voiceURI. */
export const SERVER_PREFIX = 'piper:';

/** Detail text of the error when the browser blocks sound until the page is clicked. */
export const AUDIO_BLOCKED = 'audio blocked';

export const ttsUrl = (id: string, rate: number, text: string) =>
  `/api/tts?v=${encodeURIComponent(id)}&rate=${rate}&text=${encodeURIComponent(text)}`;

/** Chrome: wait this long after speechSynthesis.cancel() before speaking again. */
const BROWSER_AFTER_CANCEL_MS = 80;
/** An utterance that has not started after this long is treated as lost. */
const BROWSER_START_TIMEOUT_MS = 2500;
/** Upper estimate of how long the browser needs for a text (ms), so a missing end event cannot block for ever. */
export const speechMs = (text: string, rate = 1) => 1500 + (text.length * 90) / Math.max(0.5, rate || 1);

export const voice = {
  on: true,
  lastAt: 0,
  uri: null as string | null,
  rate: 1.0,
  /** active language: browser voices are picked from it */
  locale: 'en' as Locale,
  /** BCP 47 tag for the browser voice */
  lang: 'en-US',
  src: null as AudioBufferSourceNode | null,
  pending: false,
  tok: 0,
  onState: null as null | ((st: VoiceState, detail?: string) => void),
  _prefetchRun: 0,
  serverUrl(text: string) { return ttsUrl(this.uri!.slice(SERVER_PREFIX.length), this.rate, text); },
  isServer() { return !!(this.uri && this.uri.startsWith(SERVER_PREFIX)); },
  /** a metronome word is being spoken by the browser voice (does not count as "speaking" for coach hints) */
  beatActive: false,
  /** the browser utterance being spoken (kept referenced: Chrome drops events of collected utterances) */
  cur: null as SpeechSynthesisUtterance | null,
  /** performance.now() until which `cur` counts as speaking at most – a hung speech engine never blocks for long */
  busyUntil: 0,
  /** performance.now() of the last speechSynthesis.cancel() */
  cancelAt: -Infinity,
  /** Our own view of the browser voice instead of `speechSynthesis.speaking`, which Chrome on macOS can leave stuck
   *  at true while nothing is heard (then every hint and metronome word was skipped). */
  speaking() {
    return this.pending || !!this.src || (!!this.cur && performance.now() < this.busyUntil);
  },
  /** Metronome word with the browser voice (no server clips). Never interrupts; `onStart` reports when the sound began. */
  beatWord: null as SpeechSynthesisUtterance | null,
  beat(text: string, volume: number, onStart?: () => void) {
    if (!('speechSynthesis' in window)) return false;
    try {
      const u = this._utterance(text);
      u.rate = Math.max(1.3, this.rate || 1.0); u.volume = volume;
      u.onstart = () => onStart?.();
      const done = () => { if (this.beatWord === u) { this.beatWord = null; this.beatActive = false; } };
      u.onend = u.onerror = done;
      this.beatActive = true; this.beatWord = u;
      // a beat word lasts well under 1.5 s; if the engine never reports the end, do not block the next one
      setTimeout(done, 1500);
      if (speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.speak(u);
      return true;
    } catch { this.beatActive = false; return false; }
  },
  /** Important announcements (segment change, sprint) interrupt everything else. */
  say(text: string) { return this._speak(text, true); },
  /** Coaching hints: only when nothing else is being said. */
  hint(text: string) { return this.speaking() ? false : this._speak(text, false); },
  /** Have announcements generated ahead of time so they play without delay. */
  async prefetch(texts: string[]) {
    if (!this.isServer()) return;
    const run = (this._prefetchRun = (this._prefetchRun || 0) + 1);
    // one after another, so live announcements never wait long behind the prefetch
    for (const t of texts) {
      if (run !== this._prefetchRun) return;
      try { await fetch(this.serverUrl(t)); } catch { return; }
    }
  },
  /** Report the state (sample button) and send errors to the server for debugging. */
  state(st: VoiceState, detail?: string) {
    if (this.onState) try { this.onState(st, detail); } catch { /* ignore */ }
    if (st === 'error') {
      console.warn('Voice:', detail);
      try { navigator.sendBeacon('/api/log', `Voice ${this.uri}: ${detail} | ${navigator.userAgent}`); } catch { /* ignore */ }
    }
  },
  _speak(text: string, interrupt: boolean) {
    if (!this.on) return false;
    this.lastAt = now();
    if (interrupt) this.stop();
    if (this.isServer()) { this._server(text); return true; }
    return this._browser(text, this.tok);
  },
  async _server(text: string) {
    const tok = ++this.tok;
    this.pending = true; this.state('loading');
    let step = 'audio context';
    try {
      const ctx = sound.get();
      step = 'loading';
      const res = await fetch(this.serverUrl(text));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.arrayBuffer();
      if (tok !== this.tok) return;
      step = 'decoding';
      const buf = await ctx.decodeAudioData(data);
      if (tok !== this.tok) return;
      step = 'playing (audio context ' + ctx.state + ')';
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 500))]);
      if (ctx.state !== 'running') throw new Error(AUDIO_BLOCKED);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const g = ctx.createGain(); g.gain.value = 1; src.connect(g); g.connect(ctx.destination);
      src.onended = () => { if (this.src === src) { this.src = null; this.state('ended'); } };
      this.src = src; this.pending = false;
      src.start();
      this.state('playing');
    } catch (e) {
      if (tok !== this.tok) return;
      this.pending = false;
      const err = e as Error | undefined;
      this.state('error', `${step}: ${err && (err.name + ' ' + err.message)}`);
      this._browser(text, this.tok); // fallback voice, so that something can be heard at all
    }
  },
  /** Start the audio context on the first click/key press (browsers require that). */
  unlock() { try { sound.get(); } catch { /* ignore */ } },
  stop() {
    this.tok++; this.pending = false;
    if (this.src) { const s = this.src; this.src = null; try { s.onended = null; s.stop(); } catch { /* ignore */ } }
    if ('speechSynthesis' in window && (this.cur || this.beatActive || speechSynthesis.speaking || speechSynthesis.pending)) {
      speechSynthesis.cancel(); this.cancelAt = performance.now();
    }
    this.cur = null; this.busyUntil = 0; this.beatActive = false; this.beatWord = null;
  },
  _utterance(text: string) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = this.lang; u.rate = this.rate || 1.0;
    const all = speechSynthesis.getVoices();
    const chosen = all.find((v) => v.voiceURI === this.uri && matchLocale(v.lang) === this.locale) || all.find((v) => matchLocale(v.lang) === this.locale);
    if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
    return u;
  },
  /** Browser voice. Chrome can drop (or hang on) an utterance spoken right after cancel(), so that waits a moment;
   *  an utterance that never starts is cancelled and reported, so the next one gets a fresh engine. */
  _browser(text: string, tok: number) {
    if (!('speechSynthesis' in window)) return false;
    const wait = Math.max(0, BROWSER_AFTER_CANCEL_MS - (performance.now() - this.cancelAt));
    const go = () => {
      if (tok !== this.tok) return; // interrupted meanwhile
      try {
        const u = this._utterance(text);
        let started = false;
        u.onstart = () => { started = true; };
        u.onend = () => { if (this.cur === u) { this.cur = null; this.busyUntil = 0; } };
        u.onerror = (e) => {
          if (this.cur === u) { this.cur = null; this.busyUntil = 0; }
          const err = (e as SpeechSynthesisErrorEvent).error;
          if (err !== 'interrupted' && err !== 'canceled') this.state('error', 'browser voice: ' + err);
        };
        this.cur = u;
        this.busyUntil = performance.now() + speechMs(text, u.rate);
        if (speechSynthesis.paused) speechSynthesis.resume();
        speechSynthesis.speak(u);
        setTimeout(() => {
          if (started || this.cur !== u) return;
          this.cur = null; this.busyUntil = 0;
          speechSynthesis.cancel(); this.cancelAt = performance.now();
          this.state('error', `browser voice did not start (voices: ${speechSynthesis.getVoices().length})`);
        }, BROWSER_START_TIMEOUT_MS);
      } catch (e) { this.cur = null; this.state('error', 'browser voice: ' + (e as Error)?.message); }
    };
    if (wait > 0) setTimeout(go, wait); else go();
    return true;
  },
};
