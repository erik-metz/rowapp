/** Metronom (Schlagtakt) über den gemeinsamen Audio-Kontext. Verhalten unverändert aus prototype/app.js. */
import { sound } from './sound';
import { SERVER_PREFIX, ttsUrl, voice } from './voice';

export type MetroMode = 'off' | 'click' | 'zug' | 'undzug';
export const METRO_MODES: Record<MetroMode, string> = { off: 'Aus', click: 'Klick', zug: '„Zug!“', undzug: '„Und – Zug!“' };

interface Clip { b: AudioBuffer; off: number }
/** Was der Takt wissen muss: läuft das Training, und welche Zugrate ist das Ziel? */
export interface MetroSource { running(): boolean; spm(): number; drill(): boolean }

export const metro = {
  ctx: null as AudioContext | null,
  buf: {} as Record<string, Clip>,
  timer: null as ReturnType<typeof setInterval> | null,
  nextT: 0,
  mode: 'off' as MetroMode,
  gain: null as GainNode | null,
  loadedFor: '',
  beats: [] as { t: number; period: number }[],
  source: { running: () => false, spm: () => 20, drill: () => false } as MetroSource,
  async init(mode: MetroMode) {
    this.mode = mode;
    try {
      this.ctx = sound.get();
      await this.ctx.resume();
      if (!this.gain) { this.gain = this.ctx.createGain(); this.gain.gain.value = 0.9; this.gain.connect(this.ctx.destination); }
      if (mode !== 'off' && mode !== 'click' && voice.isServer() && this.loadedFor !== voice.uri! + voice.rate) {
        this.buf = {};
        const drill = this.source.drill();
        for (const [k, t] of [['zug', drill ? 'Zug!' : 'Zug.'], ['und', 'und']]) this.buf[k] = await this.load(t);
        this.loadedFor = voice.uri! + voice.rate;
      }
    } catch (e) { console.warn('Metronom ohne Ton', e); }
  },
  async load(text: string): Promise<Clip> {
    const url = ttsUrl(voice.uri!.slice(SERVER_PREFIX.length), Math.max(1.15, voice.rate), text);
    const data = await (await fetch(url)).arrayBuffer();
    const b = await this.ctx!.decodeAudioData(data);
    // Stille am Anfang überspringen, damit das Wort genau auf dem Takt kommt
    const ch = b.getChannelData(0); let i = 0; while (i < ch.length && Math.abs(ch[i]) < 0.02) i++;
    return { b, off: i / b.sampleRate };
  },
  play(kind: 'zug' | 'und', when: number) {
    const c = this.ctx; if (!c || this.mode === 'off') return;
    const clip = this.buf[kind];
    const useVoice = clip && (this.mode === 'zug' || this.mode === 'undzug') && !voice.speaking();
    if (useVoice) {
      const src = c.createBufferSource(); src.buffer = clip.b;
      const g = c.createGain(); g.gain.value = kind === 'und' ? 0.55 : 1; src.connect(g); g.connect(this.gain!);
      src.start(when, clip.off);
    } else if (kind === 'zug' || this.mode === 'click') {
      // kurzer Holz-Klick (betont = Zug, leise = und)
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = kind === 'zug' ? 1250 : 800; o.type = 'triangle';
      const v = kind === 'zug' ? 0.5 : 0.22;
      g.gain.setValueAtTime(v, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
      o.connect(g); g.connect(this.gain!); o.start(when); o.stop(when + 0.1);
    }
  },
  start() {
    if (this.timer) clearInterval(this.timer);
    if (!this.ctx) return; // läuft auch bei „Aus“ – dann nur als Takt für die Anzeige
    this.nextT = 0; this.beats = [];
    this.timer = setInterval(() => this.schedule(), 25);
  },
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.beats = []; },
  /** Wo im Zugzyklus der Takt gerade ist (0 = Auslage/„Zug“, 1 = nächste Auslage) – synchron zum hörbaren Ton. */
  phase(): { p: number; period: number; n: number } | null {
    const c = this.ctx; if (!c || !this.beats.length) return null;
    const lat = (c.outputLatency || 0) + (c.baseLatency || 0), nowT = c.currentTime - lat;
    let b: { t: number; period: number } | null = null;
    for (const x of this.beats) if (x.t <= nowT) b = x;
    if (!b) return null;
    return { p: Math.min(0.999, (nowT - b.t) / b.period), period: b.period, n: Math.round(b.t / b.period) };
  },
  schedule() {
    const c = this.ctx!;
    if (!this.source.running()) { this.nextT = 0; this.beats = []; return; }
    const spm = this.source.spm(), period = 60 / spm;
    if (!this.nextT || this.nextT < c.currentTime - period) this.nextT = c.currentTime + 0.15;
    while (this.nextT < c.currentTime + 0.12) {
      this.play('zug', this.nextT);
      this.beats.push({ t: this.nextT, period }); if (this.beats.length > 4) this.beats.shift();
      if (this.mode !== 'zug') this.play('und', this.nextT + period * 0.62); // vor der nächsten Auslage
      this.nextT += period;
    }
  },
};
