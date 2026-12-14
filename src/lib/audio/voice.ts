/** Sprachausgabe: Server-Stimmen über /api/tts (Azure oder lokaler Piper/edge-Server), sonst Browser-Stimme.
 *  Wiedergabe immer über den gemeinsamen Web-Audio-Kontext. Verhalten unverändert aus prototype/app.js. */
import { now } from '../format';
import { sound } from './sound';

export type VoiceState = 'loading' | 'playing' | 'ended' | 'error';

/** Gespeicherte Stimmen-IDs: 'piper:<id>' = Server-Stimme (Name aus dem Prototyp beibehalten), sonst Browser-voiceURI. */
export const SERVER_PREFIX = 'piper:';

export const ttsUrl = (id: string, rate: number, text: string) =>
  `/api/tts?v=${encodeURIComponent(id)}&rate=${rate}&text=${encodeURIComponent(text)}`;

export const voice = {
  on: true,
  lastAt: 0,
  uri: null as string | null,
  rate: 1.0,
  src: null as AudioBufferSourceNode | null,
  pending: false,
  tok: 0,
  onState: null as null | ((st: VoiceState, detail?: string) => void),
  _prefetchRun: 0,
  serverUrl(text: string) { return ttsUrl(this.uri!.slice(SERVER_PREFIX.length), this.rate, text); },
  isServer() { return !!(this.uri && this.uri.startsWith(SERVER_PREFIX)); },
  speaking() {
    return this.pending || !!this.src || ('speechSynthesis' in window && speechSynthesis.speaking);
  },
  /** Wichtige Ansagen (Abschnittswechsel, Sprint) unterbrechen alles andere. */
  say(text: string) { return this._speak(text, true); },
  /** Coaching-Hinweise: nur wenn gerade nichts gesagt wird. */
  hint(text: string) { return this.speaking() ? false : this._speak(text, false); },
  /** Ansagen vorab erzeugen lassen, damit sie ohne Verzögerung kommen. */
  async prefetch(texts: string[]) {
    if (!this.isServer()) return;
    const run = (this._prefetchRun = (this._prefetchRun || 0) + 1);
    // nacheinander, damit Live-Ansagen nie lange hinter der Vorab-Erzeugung warten
    for (const t of texts) {
      if (run !== this._prefetchRun) return;
      try { await fetch(this.serverUrl(t)); } catch { return; }
    }
  },
  /** Zustand melden (Knopf „Probe“) und für die Fehlersuche an den Server schicken. */
  state(st: VoiceState, detail?: string) {
    if (this.onState) try { this.onState(st, detail); } catch { /* egal */ }
    if (st === 'error') {
      console.warn('Stimme:', detail);
      try { navigator.sendBeacon('/api/log', `Stimme ${this.uri}: ${detail} | ${navigator.userAgent}`); } catch { /* egal */ }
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
    let step = 'Audio-Kontext';
    try {
      const ctx = sound.get();
      step = 'Laden';
      const res = await fetch(this.serverUrl(text));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.arrayBuffer();
      if (tok !== this.tok) return;
      step = 'Dekodieren';
      const buf = await ctx.decodeAudioData(data);
      if (tok !== this.tok) return;
      step = 'Abspielen (Audio-Kontext ' + ctx.state + ')';
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 500))]);
      if (ctx.state !== 'running') throw new Error('Ton blockiert – einmal auf die Seite klicken');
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
      this._browser(text); // Ersatzstimme, damit überhaupt etwas zu hören ist
    }
  },
  /** Beim ersten Klick/Tastendruck den Audio-Kontext starten (Browser verlangen das). */
  unlock() { try { sound.get(); } catch { /* egal */ } },
  stop() {
    this.tok++; this.pending = false;
    if (this.src) { const s = this.src; this.src = null; try { s.onended = null; s.stop(); } catch { /* egal */ } }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  },
  _browser(text: string) {
    if (!('speechSynthesis' in window)) return false;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE'; u.rate = this.rate || 1.0;
      const all = speechSynthesis.getVoices();
      const chosen = all.find((v) => v.voiceURI === this.uri) || all.find((v) => v.lang && v.lang.startsWith('de'));
      if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
      speechSynthesis.speak(u);
      return true;
    } catch { return false; }
  },
};
