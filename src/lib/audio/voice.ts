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
  speaking() {
    return this.pending || !!this.src || ('speechSynthesis' in window && speechSynthesis.speaking && !this.beatActive);
  },
  /** Metronome word with the browser voice (no server clips). Never interrupts; `onStart` reports when the sound began. */
  beat(text: string, volume: number, onStart?: () => void) {
    if (!('speechSynthesis' in window)) return false;
    try {
      const u = this._utterance(text);
      u.rate = Math.max(1.3, this.rate || 1.0); u.volume = volume;
      u.onstart = () => onStart?.();
      u.onend = u.onerror = () => { this.beatActive = false; };
      this.beatActive = true;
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
    return this._browser(text);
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
      this._browser(text); // fallback voice, so that something can be heard at all
    }
  },
  /** Start the audio context on the first click/key press (browsers require that). */
  unlock() { try { sound.get(); } catch { /* ignore */ } },
  stop() {
    this.tok++; this.pending = false;
    if (this.src) { const s = this.src; this.src = null; try { s.onended = null; s.stop(); } catch { /* ignore */ } }
    if ('speechSynthesis' in window) { speechSynthesis.cancel(); this.beatActive = false; }
  },
  _utterance(text: string) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = this.lang; u.rate = this.rate || 1.0;
    const all = speechSynthesis.getVoices();
    const chosen = all.find((v) => v.voiceURI === this.uri && matchLocale(v.lang) === this.locale) || all.find((v) => matchLocale(v.lang) === this.locale);
    if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
    return u;
  },
  _browser(text: string) {
    if (!('speechSynthesis' in window)) return false;
    try {
      speechSynthesis.speak(this._utterance(text));
      return true;
    } catch { return false; }
  },
};
