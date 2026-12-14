'use strict';
/* Ruderspiel für den ESP Rowing Monitor (Christopeit WP1000)
 * Datenquellen: Web Bluetooth (ESP Rowing Monitor) oder Simulation.
 * Alles läuft im Browser, keine Server-Logik nötig.
 */

// ------------------------------------------------------------------ Hilfen
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const store = {
  get(k, d) { try { const v = localStorage.getItem('ruderspiel.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ruderspiel.' + k, JSON.stringify(v)); } catch { /* egal */ } },
};
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Bootsgeschwindigkeit aus Leistung (Concept2-Formel, wie im ESP Rowing Monitor: P = 2.8 · v³). */
const speedFromPower = (p) => (p > 0 ? Math.cbrt(p / 2.8) : 0);
function fmtTime(s) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}
const fmtPace = (p) => (p > 0 ? fmtTime(500 / speedFromPower(p)) : '–');
const fmtDist = (m) => (m >= 10000 ? (m / 1000).toFixed(2) + ' km' : Math.floor(m) + ' m');
/** kcal pro Stunde nach Concept2 (4 · W · 0,8604 + 300). */
const kcalPerHour = (p) => 4 * p * 0.8604 + 300;

// ------------------------------------------------------------------ Sprache
/** Gemeinsamer Audio-Kontext für Stimme und Metronom. Einmal per Klick gestartet,
 *  darf er danach jederzeit Ton ausgeben – auch wenn eine Ansage erst Sekunden später fertig ist. */
const sound = {
  ctx: null,
  get() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
};

const voice = {
  on: true,
  lastAt: 0,
  uri: null,      // 'piper:<stimme>' = Stimme vom lokalen Server (Piper offline oder edge:… online), sonst Browser-Stimme
  rate: 1.0,
  src: null, pending: false, tok: 0, onState: null,
  piperUrl(text) { return `/tts?v=${encodeURIComponent(this.uri.slice(6))}&rate=${this.rate}&text=${encodeURIComponent(text)}`; },
  isPiper() { return !!(this.uri && this.uri.startsWith('piper:')); },
  speaking() {
    return this.pending || !!this.src || ('speechSynthesis' in window && speechSynthesis.speaking);
  },
  /** Wichtige Ansagen (Abschnittswechsel, Sprint) unterbrechen alles andere. */
  say(text) { return this._speak(text, true); },
  /** Coaching-Hinweise: nur wenn gerade nichts gesagt wird. */
  hint(text) { return this.speaking() ? false : this._speak(text, false); },
  /** Ansagen vorab erzeugen lassen, damit sie ohne Verzögerung kommen. */
  async prefetch(texts) {
    if (!this.isPiper()) return;
    const run = (this._prefetchRun = (this._prefetchRun || 0) + 1);
    // nacheinander, damit Live-Ansagen nie lange hinter der Vorab-Erzeugung warten
    for (const t of texts) {
      if (run !== this._prefetchRun) return;
      try { await fetch(this.piperUrl(t)); } catch { return; }
    }
  },
  /** Zustand melden (Knopf „Probe“) und für die Fehlersuche an den Server schicken. */
  state(st, detail) {
    if (this.onState) try { this.onState(st, detail); } catch { /* egal */ }
    if (st === 'error') {
      console.warn('Stimme:', detail);
      try { navigator.sendBeacon('/log', `Stimme ${this.uri}: ${detail} | ${navigator.userAgent}`); } catch { /* egal */ }
    }
  },
  _speak(text, interrupt) {
    if (!this.on) return false;
    this.lastAt = now();
    if (interrupt) this.stop();
    if (this.isPiper()) { this._server(text); return true; }
    return this._browser(text);
  },
  async _server(text) {
    const tok = ++this.tok;
    this.pending = true; this.state('loading');
    let step = 'Audio-Kontext';
    try {
      const ctx = sound.get();
      step = 'Laden';
      const res = await fetch(this.piperUrl(text));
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
      this.state('error', `${step}: ${e && (e.name + ' ' + e.message)}`);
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
  _browser(text) {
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

// ------------------------------------------------------------------ Trainingsplan
const INTENSITY = {
  easy: { name: 'Gemütlich', warm: [[0.5, 18], [0.6, 19], [0.65, 19]], cool: [[0.6, 19], [0.45, 18]],
    block: [['base', 'Dauerzug', 280, 0.75, 20], ['sprint', 'Steigerung', 20, 1.0, 24]], fill: ['base', 'Dauerzug', 0.75, 20], blockLen: 300 },
  mod: { name: 'Moderat', warm: [[0.55, 18], [0.65, 20], [0.75, 21]], cool: [[0.6, 20], [0.45, 18]],
    block: [['base', 'Dauerzug', 210, 0.95, 22], ['sprint', 'Sprint', 30, 1.35, 27]], fill: ['base', 'Dauerzug', 0.95, 22], blockLen: 240 },
  hard: { name: 'Auf Zug', warm: [[0.6, 18], [0.7, 20], [0.85, 22]], cool: [[0.65, 20], [0.45, 18]],
    block: [['work', 'Belastung', 180, 1.15, 25], ['rest', 'Erholung', 60, 0.65, 20], ['sprint', 'Sprint', 30, 1.7, 30], ['rest', 'Erholung', 90, 0.65, 20]],
    fill: ['base', 'Dauerzug', 0.9, 23], blockLen: 360 },
};

function buildPlan(totalSec, intensity) {
  const cfg = INTENSITY[intensity];
  const S = Math.max(180, Math.round(totalSec));
  let warm = clamp(Math.round((S * 0.15) / 30) * 30, 120, 600);
  let cool = clamp(Math.round((S * 0.1) / 30) * 30, 120, 300);
  if (S < 900) { warm = Math.round(S * 0.2); cool = Math.round(S * 0.15); }
  const segs = [];
  const add = (kind, label, dur, pf, spm) => { if (dur > 0.5) segs.push({ kind, label, dur, pf, spm }); };

  cfg.warm.forEach(([pf, spm], i) => add('warm', `Warm-up ${i + 1}/${cfg.warm.length}`, warm / cfg.warm.length, pf, spm));
  const main = S - warm - cool;
  const nBlocks = Math.floor(main / cfg.blockLen);
  const rest = main - nBlocks * cfg.blockLen;
  const [fk, fl, fpf, fspm] = cfg.fill;
  add(fk, fl, rest, fpf, fspm);
  for (let b = 0; b < nBlocks; b++) cfg.block.forEach(([k, l, d, pf, spm]) => add(k, l, d, pf, spm));
  cfg.cool.forEach(([pf, spm], i) => add('cool', `Cooldown ${i + 1}/${cfg.cool.length}`, cool / cfg.cool.length, pf, spm));

  // gleiche Nachbarn zusammenfassen
  const merged = [];
  for (const s of segs) {
    const last = merged[merged.length - 1];
    if (last && last.kind === s.kind && last.pf === s.pf && last.spm === s.spm && last.label === s.label) last.dur += s.dur;
    else merged.push({ ...s });
  }
  const nSprint = merged.filter((s) => s.kind === 'sprint').length;
  let t = 0, k = 0;
  for (const s of merged) {
    s.start = t; t += s.dur;
    if (s.kind === 'sprint') s.label = `${s.label} ${++k}/${nSprint}`;
  }
  return { segs: merged, total: t, intensity, warm, cool, nSprint };
}

/** Plan mit Zielwatt versehen und Coach-Strecke berechnen. */
function finalizePlan(plan, ref) {
  let d = 0;
  for (const s of plan.segs) {
    s.watt = Math.round(ref * s.pf);
    s.v = speedFromPower(s.watt);
    s.d0 = d; d += s.v * s.dur;
  }
  plan.coachTotal = d;
  return plan;
}

/** Stufentest: 5 min Warm-up, dann jede Minute mehr Watt, bis die Stufe nicht mehr gehalten wird. */
function testSteps(ref) {
  return { start: Math.max(20, Math.round((ref * 0.55) / 5) * 5), inc: Math.max(5, Math.round((ref * 0.15) / 5) * 5) };
}
function makeTestPlan(ref) {
  const { start, inc } = testSteps(ref);
  const segs = [];
  [[0.4, 18, 120], [0.5, 19, 90], [0.6, 20, 90]].forEach(([pf, spm, dur], i) => segs.push({ kind: 'warm', label: `Warm-up ${i + 1}/3`, dur, pf, spm }));
  for (let k = 0; k < 30; k++) {
    const watt = start + k * inc;
    segs.push({ kind: 'step', label: `Stufe ${k + 1}`, n: k + 1, dur: 60, pf: watt / ref, spm: Math.min(34, 20 + k) });
  }
  let t = 0;
  for (const x of segs) { x.start = t; t += x.dur; }
  return finalizePlan({ segs, total: t, intensity: 'test', warm: 300, cool: 0, nSprint: 0, test: { start, inc } }, ref);
}

function makePlan(mode, amount, intensity, ref) {
  if (mode === 'test') return makeTestPlan(ref);
  if (mode === 'time') return finalizePlan(buildPlan(amount * 60, intensity), ref);
  // Strecke: Gesamtzeit so wählen, dass das Coach-Boot genau die Strecke fährt
  let S = amount / speedFromPower(ref * 0.9), plan = null;
  for (let i = 0; i < 4; i++) {
    plan = finalizePlan(buildPlan(S, intensity), ref);
    S = S * (amount / plan.coachTotal);
  }
  plan = finalizePlan(buildPlan(S, intensity), ref);
  // Restfehler auf den letzten Abschnitt verteilen
  const last = plan.segs[plan.segs.length - 1];
  last.dur = Math.max(10, last.dur + (amount - plan.coachTotal) / last.v);
  plan.total = last.start + last.dur;
  return finalizePlan(plan, ref);
}

const coachDistAt = (plan, t) => {
  for (const s of plan.segs) if (t < s.start + s.dur) return s.d0 + s.v * Math.max(0, t - s.start);
  return plan.coachTotal;
};
const coachTimeAtDist = (plan, d) => {
  for (const s of plan.segs) if (d < s.d0 + s.v * s.dur) return s.start + (d - s.d0) / s.v;
  return plan.total;
};
const segAt = (plan, t) => {
  let i = plan.segs.findIndex((s) => t < s.start + s.dur);
  if (i < 0) i = plan.segs.length - 1;
  return i;
};

// ------------------------------------------------------------------ Kraftkurven-Analyse
const IDEAL_EXP = Math.log(0.5) / Math.log(0.4); // Spitze bei 40 % des Zugs
const idealAt = (x) => Math.sin(Math.PI * Math.pow(clamp(x, 0, 1), IDEAL_EXP));

function smooth(a) {
  if (a.length < 3) return a.slice();
  return a.map((v, i) => (i === 0 || i === a.length - 1 ? v : (a[i - 1] + 2 * v + a[i + 1]) / 4));
}
function resample(a, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (a.length - 1), j = Math.floor(x), f = x - j;
    out.push(j + 1 < a.length ? a[j] * (1 - f) + a[j + 1] * f : a[a.length - 1]);
  }
  return out;
}
const meanRange = (y, a, b) => {
  const i0 = Math.floor(a * (y.length - 1)), i1 = Math.ceil(b * (y.length - 1));
  let s = 0, n = 0;
  for (let i = i0; i <= i1; i++) { s += y[i]; n++; }
  return n ? s / n : 0;
};

const IDEAL_MEAN = (() => { let s = 0; for (let i = 0; i <= 200; i++) s += idealAt(i / 200); return s / 201; })();

// text: zum Nachlesen, say: kurze Coach-Ansagen (werden abwechselnd verwendet)
const ISSUES = {
  startSlow: { region: 'beine', short: 'Druck früher ansetzen', text: '<b>Zögerlicher Start:</b> Die Kraft kommt erst spät. Nicht stärker ziehen – dieselbe Kraft nur früher ansetzen: Griff fassen, Beine sofort anschieben, nicht erst anrollen.',
    say: ['Nicht stärker, nur früher. Beine gleich an der Auslage anschieben.', 'Gleiche Kraft, aber direkt am Anfang des Zugs einsetzen.'] },
  latePeak: { region: 'beine', short: 'früher mit den Beinen', text: '<b>Kraftspitze kommt spät:</b> Früher und explosiver mit den Beinen drücken, nicht erst mit dem Rücken ziehen.',
    say: ['Früher mit den Beinen drücken. Der Zug beginnt mit den Beinen, nicht mit dem Rücken.', 'Mehr Beine am Anfang. Arme noch lang lassen.'] },
  earlyDrop: { region: 'ruecken', short: 'Druck nach den Beinen halten', text: '<b>Kraft bricht nach den Beinen ein:</b> Oberkörper früher öffnen und den Druck halten, bis die Arme übernehmen.',
    say: ['Nach den Beinen den Oberkörper aufmachen und den Druck halten.', 'Nicht nachlassen, wenn die Beine gestreckt sind. Oberkörper zurücklehnen und weiterziehen.'] },
  dip: { region: 'ruecken', short: 'flüssiger Übergang Beine → Rücken', text: '<b>Delle in der Mitte:</b> Der Übergang Beine → Oberkörper ist nicht flüssig. Oberkörper öffnen, solange die Beine noch drücken.',
    say: ['Flüssiger Übergang. Oberkörper schon öffnen, während die Beine noch drücken.', 'Keine Pause zwischen Beinen und Oberkörper. Alles in einer Bewegung.'] },
  abruptEnd: { region: 'arme', short: 'Arme durchziehen', text: '<b>Kraft endet abrupt:</b> Arme aktiv bis zum Körper durchziehen, statt den Zug abzubrechen.',
    say: ['Zum Schluss die Arme bis zum Bauch durchziehen.', 'Zug ganz zu Ende ziehen. Hände bis an den Körper.'] },
  jagged: { region: 'alle', short: 'gleichmäßiger Druck', text: '<b>Unruhige Kurve:</b> Gleichmäßig und kontrolliert Druck aufbauen, nicht ruckartig ziehen.',
    say: ['Gleichmäßig ziehen, nicht reißen.'] },
  rushed: { region: 'alle', short: 'ruhiger nach vorne rollen', text: '<b>Zu schnell nach vorne:</b> Die Erholung sollte etwa doppelt so lang sein wie der Zug. Hände zuerst raus, dann Oberkörper vor, dann die Beine beugen.',
    say: ['Ruhiger nach vorne rollen. Erst die Hände raus, dann den Oberkörper, dann die Beine.', 'Mehr Zeit in der Erholung. Hände zuerst wegbringen, dann langsam vorrollen.'] },
  armsEarly: { region: 'beine', short: 'Arme lang lassen', text: '<b>Arme ziehen zu früh:</b> Zu Beginn kommt kaum Kraft an. Arme lang lassen, bis die Beine fast gestreckt sind.',
    say: ['Arme lang lassen, bis die Beine gestreckt sind. Erst dann mit den Armen ziehen.'] },
};
const GOOD_SAY = ['Sehr sauberer Zug. Weiter so.', 'Gute Kurve. Genau so.', 'Schöner Rhythmus. Bleib dran.'];

// ---------- Coach-Stil: freundlich oder Drill-Instructor
const KIND_NAME = { warm: 'Warm-up', base: 'Dauerzug', sprint: 'Sprint', work: 'Belastung', rest: 'Erholung', cool: 'Cooldown', step: 'Stufe' };
const DRILL_ISSUES = {
  startSlow: ['Nicht fester, früher! Beine sofort an der Auslage!', 'Gleiche Kraft, aber sofort! Nicht erst anrollen!'],
  latePeak: ['Früher mit den Beinen! Der Zug fängt mit den Beinen an, nicht mit dem Rücken!', 'Beine zuerst! Wie oft soll ich das noch sagen?'],
  earlyDrop: ['Nicht schlappmachen nach den Beinen! Oberkörper auf und weiterziehen!', 'Druck halten! Bis zum Ende, nicht bis zur Hälfte!'],
  dip: ['Ein Zug, eine Bewegung! Keine Pause zwischen Beinen und Oberkörper!', 'Flüssig! Oberkörper auf, solange die Beine noch drücken!'],
  abruptEnd: ['Zieh durch bis zum Bauch! Halbe Sachen gibt es hier nicht!', 'Arme durchziehen! Ganz! Bis an den Körper!'],
  jagged: ['Gleichmäßig ziehen! Nicht reißen wie ein Anfänger!'],
  rushed: ['Nicht nach vorne hetzen! Hände raus, Oberkörper, dann Beine! In der Reihenfolge!', 'Ruhig nach vorne! Die Kraft kommt im Zug, nicht beim Zurückrollen!'],
  armsEarly: ['Arme lang lassen! Erst Beine, dann Arme! Grundausbildung!'],
};
const PHRASES = {
  nett: {
    ready: () => 'Training bereit. Der erste Zug startet die Uhr.',
    go: (ph) => `Los gehts. ${ph}.`,
    seg: (s) => s.kind === 'warm' ? `Warm-up. Ganz locker, Zugrate ${s.spm}, etwa ${s.watt} Watt.` : s.kind === 'step' ? (s.n === 1 ? `Der Test beginnt. Stufe 1. ${s.watt} Watt. Jede Minute wird es etwas mehr.` : `Stufe ${s.n}. ${s.watt} Watt.`)
      : `${KIND_NAME[s.kind]}. Zugrate ${s.spm}. Leistung ${s.watt} Watt.`,
    testLow: (s) => [`Halten! ${s.watt} Watt. Noch nicht aufgeben.`, `Dranbleiben! Kräftig mit den Beinen. ${s.watt} Watt.`],
    testEnd: (w) => `Test beendet. Deine Maximalleistung: ${w} Watt. Jetzt ein paar Minuten locker ausrudern.`,
    sprintSoon: (s) => `Sprint in 5 Sekunden. Zugrate ${s.spm}. Leistung ${s.watt} Watt.`,
    sprintDone: () => 'Sprint geschafft. Gut gemacht.',
    sprintMiss: () => 'Sprint vorbei. Beim nächsten Mal etwas mehr Druck.',
    finish: () => 'Geschafft! Super Training.',
    aborted: () => 'Training beendet.',
    pLow: (s) => [`Mehr Druck. Ziel ${s.watt} Watt.`, `Kräftiger mit den Beinen abdrücken. ${s.watt} Watt.`],
    sLow: (s) => [`Schlagzahl erhöhen auf ${s.spm}.`, `Etwas zügiger nach vorne. Zugrate ${s.spm}.`],
    sHigh: (s) => [`Ruhiger. Zugrate ${s.spm}. Länger gleiten lassen.`, `Weniger Schläge, dafür kräftiger. Zugrate ${s.spm}.`],
    pHigh: (s) => [`Etwas lockerer. ${s.watt} Watt reichen.`],
    issue: (k) => ISSUES[k].say,
    good: () => GOOD_SAY,
    test: () => 'Sprint in 5 Sekunden. Zugrate 27. Leistung 81 Watt. Früher mit den Beinen drücken.',
  },
  drill: {
    ready: () => 'Achtung! Auf die Rollsitze! Der erste Zug startet die Uhr. Wir beginnen locker.',
    go: (ph) => ph === 'Warm-up' ? 'Abmarsch! Locker einrudern, die Muskeln warm machen.' : `Los, los, los! ${ph}! Abmarsch!`,
    seg: (s) => ({
      warm: `Warm-up. Zugrate ${s.spm}, etwa ${s.watt} Watt. Ganz locker, noch nicht powern.`,
      base: `Dauerzug! Zugrate ${s.spm}! ${s.watt} Watt! Keine Ausreden!`,
      work: `Belastung! Zugrate ${s.spm}! ${s.watt} Watt! Jetzt wird gearbeitet!`,
      sprint: `Sprint! Zugrate ${s.spm}! ${s.watt} Watt! Gib alles, was du hast!`,
      rest: `Erholung! Zugrate ${s.spm}. Durchatmen, aber nicht ausruhen!`,
      cool: `Cooldown. Zugrate ${s.spm}. Locker ausrudern. Das hast du dir verdient.`,
      step: s.n === 1 ? `Der Test beginnt! Stufe 1! ${s.watt} Watt! Jede Minute legen wir nach!` : `Stufe ${s.n}! ${s.watt} Watt! Weiter!`,
    })[s.kind],
    testLow: (s) => [`Halten! ${s.watt} Watt! Du gibst jetzt nicht auf!`, `Beißen! ${s.watt} Watt! Schmerz ist nur Schwäche, die den Körper verlässt!`],
    testEnd: (w) => `Test beendet! ${w} Watt Maximalleistung! Jetzt locker ausrudern, Rekrut!`,
    sprintSoon: (s) => `Sprint in 5 Sekunden! Mach dich bereit! ${s.watt} Watt, Zugrate ${s.spm}!`,
    sprintDone: () => 'Sprint geschafft! Nicht schlecht, Rekrut!',
    sprintMiss: () => 'Das war kein Sprint, das war ein Spaziergang! Beim nächsten will ich mehr sehen!',
    finish: () => 'Geschafft! Gute Arbeit, Rekrut! Wegtreten!',
    aborted: () => 'Aufgegeben? Das merk ich mir!',
    pLow: (s) => [`Mehr Druck! ${s.watt} Watt! Das ist hier kein Kaffeekränzchen!`, `Beine! Drück das Wasser weg! ${s.watt} Watt!`, `Ist das alles? ${s.watt} Watt will ich sehen!`],
    sLow: (s) => [`Schneller! Zugrate ${s.spm}! Hopp, hopp!`, `Tempo! Zugrate ${s.spm}! Nicht einschlafen!`],
    sHigh: (s) => [`Nicht hetzen! Zugrate ${s.spm}! Kraft statt Hektik!`, `Langsamer nach vorne! Zugrate ${s.spm}! Du bist nicht auf der Flucht!`],
    pHigh: (s) => [`Langsam, Tiger! ${s.watt} Watt reichen. Spar dir das für den Sprint!`],
    issue: (k) => DRILL_ISSUES[k] || ISSUES[k].say,
    good: () => ['Sauber! So will ich das sehen!', 'Jawohl! Genau so weiter!', 'Das ist ein Zug! Weiter so!'],
    test: () => 'Sprint in 5 Sekunden! Mach dich bereit! Mehr Druck! Das ist hier kein Kaffeekränzchen!',
  },
};
const P = () => PHRASES[(typeof settings !== 'undefined' && settings.coachStyle) || 'nett'];

function analyzeCurve(raw) {
  if (!raw || raw.length < 4) return null;
  const peakRaw = Math.max(...raw);
  if (!(peakRaw > 1)) return null;
  const sm = smooth(raw);
  const peak = Math.max(...sm);
  const y = resample(sm.map((v) => Math.max(0, v) / peak), 60);
  const n = y.length;
  let pi = 0; for (let i = 1; i < n; i++) if (y[i] > y[pi]) pi = i;
  const peakPos = pi / (n - 1);
  let se = 0; for (let i = 0; i < n; i++) { const d = y[i] - idealAt(i / (n - 1)); se += d * d; }
  const rmse = Math.sqrt(se / n);
  // Rauigkeit auf den Rohdaten
  const yr = raw.map((v) => Math.max(0, v) / peakRaw);
  let rough = 0; for (let i = 1; i < yr.length - 1; i++) rough += Math.abs(yr[i - 1] - 2 * yr[i] + yr[i + 1]);
  rough /= Math.max(1, yr.length - 2);

  const issues = [];
  if (y[Math.round(0.12 * (n - 1))] < 0.35) issues.push('startSlow');
  if (peakPos > 0.55) issues.push('latePeak');
  if (peakPos < 0.28 && meanRange(y, 0.5, 0.8) < 0.5) issues.push('earlyDrop');
  // Delle: lokales Minimum zwischen 25 % und 80 %, das deutlich unter beiden Seiten liegt
  for (let i = Math.round(0.25 * (n - 1)); i <= Math.round(0.8 * (n - 1)); i++) {
    const before = Math.max(...y.slice(0, i)), after = Math.max(...y.slice(i + 1));
    if (y[i] < 0.82 * Math.min(before, after) && after > 0.5) { issues.push('dip'); break; }
  }
  if (meanRange(y, 0.88, 1) < 0.08 && y[Math.round(0.75 * (n - 1))] > 0.5) issues.push('abruptEnd');
  if (rough > 0.16) issues.push('jagged');
  if (issues.includes('startSlow') && issues.includes('latePeak')) issues.splice(0, issues.length, 'armsEarly', ...issues.filter((k) => k !== 'startSlow' && k !== 'latePeak'));

  const score = Math.round(clamp(100 - rmse * 190 - (issues.includes('jagged') ? 8 : 0), 0, 100));
  return { score, peakPos, issues, norm: y, peak: peakRaw, raw };
}

// ------------------------------------------------------------------ Gerätezustand
const dev = {
  source: null,      // 'ble' | 'sim'
  connected: false,
  distance: 0,       // m, kumuliert seit ESP-Start
  lastDistAt: 0,
  strokes: null,
  power: 0,          // W, letzter Zug
  spm: 0,
  drive: 0, recovery: 0,
  lastActivity: 0,
  lastStrokeAt: 0,
  strokeTimes: [],
};

function dataIn(d) {
  const t = now();
  if (d.distance != null) {
    if (d.distance > dev.distance + 0.05) dev.lastActivity = t;
    dev.distance = d.distance; dev.lastDistAt = t;
  }
  if (d.power != null) dev.power = Math.max(0, d.power);
  if (d.drive != null && d.recovery != null && d.drive + d.recovery > 0.5) {
    dev.drive = d.drive; dev.recovery = d.recovery;
    dev.spm = 60 / (d.drive + d.recovery);
  }
  if (d.strokes != null) {
    if (dev.strokes != null && d.strokes !== dev.strokes) {
      const n = (d.strokes - dev.strokes + 65536) % 65536;
      if (n > 0 && n < 20) {
        dev.lastActivity = t;
        dev.strokeTimes.push(t);
        if (dev.strokeTimes.length > 6) dev.strokeTimes.shift();
        if (!(d.drive != null) && dev.strokeTimes.length >= 2) {
          const st = dev.strokeTimes, dt = (st[st.length - 1] - st[st.length - 2]) / 1000;
          if (dt > 0.8 && dt < 8) dev.spm = 60 / dt;
        }
        dev.lastStrokeAt = t;
        // kurz warten, bis Leistung/Kraftkurve des Zugs auch angekommen sind
        setTimeout(() => game.onStroke(), 350);
      }
    }
    dev.strokes = d.strokes;
  }
}

// ------------------------------------------------------------------ Bluetooth (ESP Rowing Monitor)
const UUID = {
  cps: 0x1818, cpm: 0x2a63, ftms: 0x1826, rower: 0x2ad1, csc: 0x1816,
  ext: 'a72a5762-803b-421d-a759-f0314153da97',
  extMetrics: '808a0d51-efae-4f0c-b2e0-48bc180d65c3',
  forces: '3d9c2760-cf91-41ee-87e9-fd99d5f129a4',
};
const ble = { device: null, forceBuf: [], wanted: false };

function parseCps(dv) {
  const flags = dv.getUint16(0, true);
  const power = dv.getInt16(2, true);
  let o = 4, distance = null, strokes = null;
  if (flags & 0x01) o += 1;
  if (flags & 0x04) o += 2;
  if (flags & 0x10) { distance = dv.getUint32(o, true) / 100; o += 6; }
  if (flags & 0x20) { strokes = dv.getUint16(o, true); o += 4; }
  dataIn({ power, distance, strokes });
}
function parseFtmsRower(dv) {
  const f = dv.getUint16(0, true);
  let o = 2; const d = {};
  if (!(f & 0x01)) { o += 1; d.strokes = dv.getUint16(o, true); o += 2; }
  if (f & 0x02) o += 1;
  if (f & 0x04) { d.distance = dv.getUint16(o, true) + (dv.getUint8(o + 2) << 16); o += 3; }
  if (f & 0x08) o += 2;
  if (f & 0x10) o += 2;
  if (f & 0x20) { d.power = dv.getInt16(o, true); o += 2; }
  dataIn(d);
}
function parseExt(dv) {
  dataIn({ power: dv.getInt16(0, true), drive: dv.getUint16(2, true) / 4096, recovery: dv.getUint16(4, true) / 4096 });
}
function parseForces(dv) {
  const total = dv.getUint8(0), idx = dv.getUint8(1);
  if (idx === 1) ble.forceBuf = [];
  for (let o = 2; o + 4 <= dv.byteLength; o += 4) ble.forceBuf.push(dv.getFloat32(o, true));
  if (idx === total) { forcesIn(ble.forceBuf.slice()); ble.forceBuf = []; }
}

async function bleConnect() {
  if (!navigator.bluetooth) {
    alert('Dieser Browser hat kein Web Bluetooth. Bitte Chrome verwenden (bei Brave: brave://flags/#brave-web-bluetooth-api aktivieren).');
    return;
  }
  setConn('suche …');
  try {
    ble.device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: 'ESP Rowing' }],
      optionalServices: [UUID.cps, UUID.ftms, UUID.csc, UUID.ext],
    });
  } catch (e) { setConn('nicht verbunden'); return; }
  ble.wanted = true;
  ble.device.addEventListener('gattserverdisconnected', onBleDisconnect);
  await bleSetup();
}

async function bleSetup() {
  try {
    setConn('verbinde …');
    const server = await ble.device.gatt.connect();
    let base = false;
    try {
      const ch = await (await server.getPrimaryService(UUID.cps)).getCharacteristic(UUID.cpm);
      ch.addEventListener('characteristicvaluechanged', (e) => parseCps(e.target.value));
      await ch.startNotifications(); base = true;
    } catch { /* evtl. FTMS */ }
    if (!base) {
      try {
        const ch = await (await server.getPrimaryService(UUID.ftms)).getCharacteristic(UUID.rower);
        ch.addEventListener('characteristicvaluechanged', (e) => parseFtmsRower(e.target.value));
        await ch.startNotifications(); base = true;
      } catch { /* weiter */ }
    }
    try {
      const svc = await server.getPrimaryService(UUID.ext);
      const em = await svc.getCharacteristic(UUID.extMetrics);
      em.addEventListener('characteristicvaluechanged', (e) => parseExt(e.target.value));
      await em.startNotifications();
      const fc = await svc.getCharacteristic(UUID.forces);
      fc.addEventListener('characteristicvaluechanged', (e) => parseForces(e.target.value));
      await fc.startNotifications();
    } catch (e) { console.warn('Erweiterte Daten nicht verfügbar', e); }
    if (!base) throw new Error('Keine Ruderdaten gefunden');
    dev.source = 'ble'; dev.connected = true;
    setConn('verbunden mit ' + (ble.device.name || 'Rudergerät'), true);
  } catch (e) {
    console.error(e);
    setConn('Verbindung fehlgeschlagen – nochmal versuchen');
  }
}

async function onBleDisconnect() {
  dev.connected = false;
  setConn('Verbindung verloren – verbinde neu …');
  game.banner('Verbindung zum Rudergerät verloren – verbinde neu …');
  for (let i = 0; i < 10 && ble.wanted && !dev.connected; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    try { await bleSetup(); } catch { /* nächster Versuch */ }
  }
}

function setConn(text, ok) {
  const el = $('conn-status');
  el.textContent = text; el.className = ok ? 'ok' : 'muted';
  $('start-btn').disabled = !(dev.connected);
}

// ------------------------------------------------------------------ Simulation (zum Testen ohne Gerät)
const sim = {
  level: 1.0, running: false, dist: 0, strokes: 0, timer: null, nextStroke: 0, lastT: 0, curP: 0,
  start() {
    dev.source = 'sim'; dev.connected = true; this.running = true;
    this.lastT = now(); this.nextStroke = now() + 1500;
    $('sim-box').classList.remove('hidden');
    setConn('Simulation aktiv', true);
    clearInterval(this.timer);
    this.timer = setInterval(() => this.step(), 100);
    this.showLevel();
  },
  showLevel() { $('sim-level').textContent = Math.round(this.level * 100) + ' % vom Ziel'; },
  step() {
    const t = now(), dt = (t - this.lastT) / 1000; this.lastT = t;
    const active = game.active && !game.finished;
    const tgt = game.active ? game.currentTarget() : { watt: 60, spm: 20 };
    if (active && t >= this.nextStroke) {
      const p = Math.max(5, tgt.watt * this.level * (0.92 + Math.random() * 0.16));
      const spm = Math.max(12, tgt.spm + (Math.random() * 2 - 1) + (this.level - 1) * 6);
      const cyc = 60 / spm, drive = clamp(cyc * 0.36, 0.45, 1.0);
      this.curP = p; this.strokes++;
      this.nextStroke = t + cyc * 1000;
      const strokes = this.strokes, dist = this.dist;
      setTimeout(() => {
        dataIn({ power: p, drive, recovery: cyc - drive });
        forcesIn(simCurve(p, cyc));
        dataIn({ strokes, distance: dist });
      }, drive * 1000);
    }
    if (active || this.curP > 0) {
      if (!active || t - this.nextStroke > 3000) this.curP *= 0.97;
      this.dist += speedFromPower(this.curP) * dt;
    }
    if (Math.floor(t / 1000) !== Math.floor((t - dt * 1000) / 1000)) dataIn({ distance: this.dist });
  },
};

function simCurve(power, cyc) {
  // Energie pro Zug / Zuglänge ≈ mittlere Kraft
  const meanF = (power * cyc) / 1.2, peak = meanF / 0.62;
  const n = 22 + Math.round(Math.random() * 6);
  const r = Math.random();
  const exp = r < 0.18 ? 1.25 : r < 0.3 ? 0.45 : IDEAL_EXP * (0.9 + Math.random() * 0.2);
  const dip = r > 0.3 && r < 0.45;
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    let y = Math.sin(Math.PI * Math.pow(x, exp));
    if (dip) y *= 1 - 0.5 * Math.exp(-Math.pow((x - 0.55) / 0.08, 2));
    y = Math.max(0, y + (Math.random() - 0.5) * 0.05);
    out.push(peak * (0.08 + 0.92 * y));
  }
  return out;
}

// ------------------------------------------------------------------ Kraftkurven-Eingang
const forces = { list: [], analyses: [], lastAt: 0 };
function forcesIn(arr) {
  const clean = arr.filter((v) => Number.isFinite(v));
  if (clean.length < 3) return;
  const prev = forces.list[forces.list.length - 1];
  if (prev && prev.length === clean.length && prev.every((v, i) => Math.abs(v - clean[i]) < 1e-3)) return; // doppelt
  forces.list.push(clean);
  if (forces.list.length > 30) forces.list.shift();
  const a = analyzeCurve(clean);
  forces.analyses.push(a);
  if (forces.analyses.length > 30) forces.analyses.shift();
  forces.lastAt = now();
  if (a) game.onCurve(a);
  drawForce();
}

// ------------------------------------------------------------------ Spiel / Training
// ------------------------------------------------------------------ Metronom (Schlagtakt)
const METRO_MODES = { off: 'Aus', click: 'Klick', zug: '„Zug!“', undzug: '„Und – Zug!“' };
const metro = {
  ctx: null, buf: {}, timer: null, nextT: 0, mode: 'off', lastSpm: 0, gain: null, loadedFor: '',
  beats: [],
  async init(mode) {
    this.mode = mode;
    try {
      this.ctx = sound.get();
      await this.ctx.resume();
      if (!this.gain) { this.gain = this.ctx.createGain(); this.gain.gain.value = 0.9; this.gain.connect(this.ctx.destination); }
      if (mode !== 'off' && mode !== 'click' && voice.isPiper() && this.loadedFor !== voice.uri + voice.rate) {
        this.buf = {};
        const drill = settings.coachStyle === 'drill';
        for (const [k, t] of [['zug', drill ? 'Zug!' : 'Zug.'], ['und', 'und']]) this.buf[k] = await this.load(t);
        this.loadedFor = voice.uri + voice.rate;
      }
    } catch (e) { console.warn('Metronom ohne Ton', e); }
  },
  async load(text) {
    const url = `/tts?v=${encodeURIComponent(voice.uri.slice(6))}&rate=${Math.max(1.15, voice.rate)}&text=${encodeURIComponent(text)}`;
    const data = await (await fetch(url)).arrayBuffer();
    const b = await this.ctx.decodeAudioData(data);
    // Stille am Anfang überspringen, damit das Wort genau auf dem Takt kommt
    const ch = b.getChannelData(0); let i = 0; while (i < ch.length && Math.abs(ch[i]) < 0.02) i++;
    return { b, off: i / b.sampleRate };
  },
  play(kind, when) {
    const c = this.ctx; if (!c || this.mode === 'off') return;
    const clip = this.buf[kind];
    const useVoice = clip && (this.mode === 'zug' || this.mode === 'undzug') && !voice.speaking();
    if (useVoice) {
      const src = c.createBufferSource(); src.buffer = clip.b;
      const g = c.createGain(); g.gain.value = kind === 'und' ? 0.55 : 1; src.connect(g); g.connect(this.gain);
      src.start(when, clip.off);
    } else if (kind === 'zug' || this.mode === 'click') {
      // kurzer Holz-Klick (betont = Zug, leise = und)
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = kind === 'zug' ? 1250 : 800; o.type = 'triangle';
      const v = kind === 'zug' ? 0.5 : 0.22;
      g.gain.setValueAtTime(v, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
      o.connect(g); g.connect(this.gain); o.start(when); o.stop(when + 0.1);
    }
  },
  start() {
    clearInterval(this.timer);
    if (!this.ctx) return; // läuft auch bei „Aus“ – dann nur als Takt für die Anzeige
    this.nextT = 0; this.beats = [];
    this.timer = setInterval(() => this.schedule(), 25);
  },
  stop() { clearInterval(this.timer); this.timer = null; this.beats = []; },
  /** Wo im Zugzyklus der Takt gerade ist (0 = Auslage/„Zug“, 1 = nächste Auslage) – synchron zum hörbaren Ton. */
  phase() {
    const c = this.ctx; if (!c || !this.beats.length) return null;
    const lat = (c.outputLatency || 0) + (c.baseLatency || 0), nowT = c.currentTime - lat;
    let b = null;
    for (const x of this.beats) if (x.t <= nowT) b = x;
    if (!b) return null;
    return { p: Math.min(0.999, (nowT - b.t) / b.period), period: b.period, n: Math.round(b.t / b.period) };
  },
  schedule() {
    const c = this.ctx, g = game;
    if (!g.active || g.finished || !g.started || g.paused) { this.nextT = 0; this.beats = []; return; }
    const spm = g.currentTarget().spm, period = 60 / spm;
    if (!this.nextT || this.nextT < c.currentTime - period) this.nextT = c.currentTime + 0.15;
    while (this.nextT < c.currentTime + 0.12) {
      this.play('zug', this.nextT);
      this.beats.push({ t: this.nextT, period }); if (this.beats.length > 4) this.beats.shift();
      if (this.mode !== 'zug') this.play('und', this.nextT + period * 0.62); // vor der nächsten Auslage
      this.nextT += period;
    }
  },
};

const game = {
  active: false, finished: false, started: false, paused: true,
  plan: null, mode: 'time', amount: 30, intensity: 'mod', ref: 60,
  elapsed: 0, lastTick: 0, startDist: 0, startStrokes: 0, dispDist: 0,
  score: 0, streak: 0, kcal: 0, segIdx: -1, strokeLog: [], track: [], bestGhost: null,
  pSmooth: 0, sprintAnnounced: -1, phi: 0, bestCurve: null, lastTrackT: -99, strokeLen: 0, cue: { at: 0, key: null, n: {}, goodAt: 0 }, recent: [],

  start() {
    const amount = settings.amount, mode = settings.mode;
    this.mode = mode; this.amount = amount; this.intensity = settings.intensity; this.ref = settings.ref;
    this.plan = makePlan(mode, amount, this.intensity, this.ref);
    this.key = mode === 'test' ? 'test' : `${mode}|${amount}|${this.intensity}`;
    this.test = mode === 'test' ? { lowFor: 0, lowStart: null, warned: -1, result: null } : null;
    this.bestGhost = settings.best ? bestRun(this.key) : null;
    Object.assign(this, { active: true, finished: false, started: false, paused: true, elapsed: 0, score: 0, streak: 0, kcal: 0,
      segIdx: -1, strokeLog: [], track: [[0, 0]], pSmooth: 0, sprintAnnounced: -1, phi: 0, bestCurve: null, lastTrackT: -99, dispDist: 0, strokeLen: 0, cue: { at: now(), key: null, n: {}, goodAt: now() }, recent: [] });
    this.startDist = dev.distance; this.startStrokes = dev.strokes;
    forces.list = []; forces.analyses = [];
    this.segStats = this.plan.segs.map(() => ({ strokes: 0, inZone: 0, pSum: 0, spmSum: 0, powerOk: 0 }));
    voice.on = settings.voice;
    $('setup').classList.add('hidden'); $('result').classList.add('hidden'); $('game').classList.remove('hidden');
    $('paused').classList.remove('hidden');
    $('m-dist-label').textContent = mode === 'dist' ? 'Noch' : 'Strecke';
    buildTimeline($('timeline'), this.plan);
    $('tip').innerHTML = 'Die Kurve erscheint nach jedem Zug.';
    $('focus').textContent = '';
    $('quality').innerHTML = '–<small> / 100 Technik</small>';
    resizeCanvases();
    const ph = P();
    voice.say(ph.ready());
    const pre = new Set([ph.go('Warm-up'), ph.sprintDone(), ph.sprintMiss(), ph.finish()]);
    if (this.test) this.plan.segs.slice(0, 18).forEach((s) => s.kind === 'step' && ph.testLow(s).forEach((t) => pre.add(t)));
    this.plan.segs.forEach((s) => {
      pre.add(ph.seg(s));
      if (s.kind === 'sprint') pre.add(ph.sprintSoon(s));
      ['pLow', 'sLow', 'sHigh', 'pHigh'].forEach((k) => ph[k](s).forEach((t) => pre.add(t)));
    });
    Object.keys(ISSUES).forEach((k) => ph.issue(k).forEach((t) => pre.add(t)));
    ph.good().forEach((t) => pre.add(t));
    voice.prefetch([...pre]);
    this.lastTick = now();
    metro.init(settings.metro).then(() => metro.start());
    awake.on();
  },

  dist() { return Math.max(0, dev.distance - this.startDist); },
  planTime() { return this.mode === 'dist' ? coachTimeAtDist(this.plan, this.dispDist) : this.elapsed; },
  currentTarget() {
    const s = this.plan.segs[segAt(this.plan, this.planTime())];
    return { watt: s.watt, spm: s.spm, seg: s };
  },

  tick() {
    const t = now(), dt = Math.min(0.25, (t - this.lastTick) / 1000); this.lastTick = t;
    if (!this.active || this.finished) return;
    const activeRowing = t - dev.lastActivity < 6000;
    if (!this.started && activeRowing && dev.lastActivity > 0 && this.dist() > 0.5) {
      this.started = true; this.paused = false; $('paused').classList.add('hidden');
      voice.say(P().go(this.plan.segs[0].label.replace(/ \d\/\d/, '')));
    }
    if (this.started) {
      const shouldPause = !activeRowing;
      if (shouldPause !== this.paused) {
        this.paused = shouldPause;
        $('paused').innerHTML = 'Pause<br><small style="font-size:18px">Weiterrudern setzt das Training fort</small>';
        $('paused').classList.toggle('hidden', !shouldPause);
      }
      if (!this.paused) {
        this.elapsed += dt;
        this.kcal += (kcalPerHour(this.pSmooth || dev.power) / 3600) * dt;
      }
    }
    // Strecke weich darstellen (BLE meldet etwa jede Sekunde)
    const p = activeRowing ? dev.power : 0;
    const extra = Math.min(1.2, (t - dev.lastDistAt) / 1000) * speedFromPower(p);
    const est = this.dist() + (activeRowing ? extra : 0);
    if (est > this.dispDist) this.dispDist += (est - this.dispDist) * Math.min(1, dt * 3);
    if (this.started && this.elapsed - this.lastTrackT >= 2) { this.track.push([+this.elapsed.toFixed(1), +this.dispDist.toFixed(1)]); this.lastTrackT = this.elapsed; }
    // Ruderbewegung für die Animation
    if (activeRowing && dev.spm > 0) this.phi = (this.phi + (dt * dev.spm) / 60) % 1;

    // Abschnittswechsel
    const pt = this.planTime(), si = segAt(this.plan, pt);
    if (this.started && si !== this.segIdx) { this.segIdx = si; this.onSegment(si); }
    const seg = this.plan.segs[si];
    const next = this.plan.segs[si + 1];
    if (this.started && next && next.kind === 'sprint' && this.sprintAnnounced !== si + 1) {
      const left = this.mode === 'dist' ? (next.d0 - this.dispDist) / Math.max(1, speedFromPower(this.pSmooth || seg.watt)) : next.start - pt;
      if (left <= 5) { this.sprintAnnounced = si + 1; this.banner('Sprint in 5 Sekunden!'); voice.say(P().sprintSoon(next)); this.cue.at = now(); }
    }
    if (this.test && this.started) this.testCheck(seg, dt);
    if (this.finished) return;
    // Ende
    if (this.started && (((this.mode === 'time' || this.mode === 'test') && this.elapsed >= this.plan.total) || (this.mode === 'dist' && this.dist() >= this.amount))) this.finish();
  },

  /** Stufentest: Ende, wenn die Zielleistung 15 s lang klar verfehlt wird oder nicht mehr gerudert wird. */
  testCheck(seg, dt) {
    const T = this.test;
    if (seg.kind !== 'step') return;
    const into = this.planTime() - seg.start;
    if (this.paused) { this.finishTest(Math.max(seg.start, this.elapsed - 6)); return; }
    const low = this.pSmooth > 0 && this.pSmooth < seg.watt * 0.92 && (into > 15 || seg.n > 1);
    if (low) {
      if (T.lowStart == null) T.lowStart = this.elapsed;
      T.lowFor += dt;
      if (T.lowFor > 4 && T.warned !== seg.n) { T.warned = seg.n; this.banner(`Halten! ${seg.watt} W`); voice.say(P().testLow(seg)[seg.n % 2]); }
      if (T.lowFor >= 15) this.finishTest(T.lowStart);
    } else { T.lowFor = 0; T.lowStart = null; }
  },
  finishTest(failT) {
    const { start, inc } = this.plan.test;
    const steps = this.plan.segs.filter((s) => s.kind === 'step');
    const first = steps[0].start;
    const tIn = Math.max(0, failT - first);
    const done = Math.floor(tIn / 60);
    // Maximalleistung (MAP): letzte volle Stufe + Anteil der angefangenen Stufe
    const map = done === 0 ? Math.round(start * (tIn / 60)) : Math.round(start + (done - 1) * inc + ((tIn % 60) / 60) * inc);
    const peak = Math.max(0, ...this.strokeLog.map((x) => x.p));
    const maxSpm = Math.max(0, ...this.strokeLog.map((x) => x.spm));
    this.test.result = tIn < 60 ? null : { map, done, peak, maxSpm, ftp: Math.round(map * 0.75), ref: Math.round((map * 0.72) / 5) * 5 };
    this.finish(!this.test.result);
  },

  onSegment(i) {
    const s = this.plan.segs[i];
    const prev = this.plan.segs[i - 1];
    if (prev && prev.kind === 'sprint') {
      const st = this.segStats[i - 1];
      if (st.strokes && st.powerOk / st.strokes >= 0.6) { this.score += 50; this.banner('Sprint geschafft! +50'); voice.say(P().sprintDone()); }
      else { this.banner('Sprint vorbei – nächstes Mal mehr Druck!'); voice.say(P().sprintMiss()); }
      if (s.kind !== 'sprint') setTimeout(() => this.announce(s), 2200);
      return;
    }
    this.announce(s);
  },
  announce(s) {
    const txt = { warm: 'Warm-up', base: 'Dauerzug', sprint: 'Sprint', work: 'Belastung', rest: 'Erholung', cool: 'Cooldown' }[s.kind];
    this.banner(`${s.label}: ${s.watt} W · ${s.spm} Züge/min`);
    voice.say(P().seg(s));
    this.cue.at = now();
  },

  zone() {
    const tg = this.currentTarget();
    const p = this.pSmooth, spm = dev.spm;
    const hardSeg = ['sprint', 'work', 'step'].includes(tg.seg.kind);
    const pr = tg.watt ? p / tg.watt : 1;
    const easy = ['warm', 'cool'].includes(tg.seg.kind); // Warm-up/Cooldown: Richtwerte, kein Druck
    const pz = easy ? (pr > 1.35 ? 'high' : 'ok') : pr < 0.9 ? 'low' : pr > 1.25 && !hardSeg ? 'high' : 'ok';
    const tol = easy ? 4 : 2;
    const sz = spm < tg.spm - tol ? (easy ? 'ok' : 'low') : spm > tg.spm + tol ? 'high' : 'ok';
    return { pz, sz, tg };
  },

  onStroke() {
    if (!this.active || this.finished || !this.started) return;
    this.pSmooth = this.pSmooth ? this.pSmooth * 0.5 + dev.power * 0.5 : dev.power;
    const { pz, sz } = this.zone();
    const inZone = pz === 'ok' && sz === 'ok';
    this.streak = inZone ? this.streak + 1 : 0;
    const a = forces.analyses[forces.analyses.length - 1];
    const fresh = a && now() - forces.lastAt < 2500;
    const q = fresh ? a.score : 0;
    const pts = Math.round(((pz === 'ok' ? 10 : 0) + (sz === 'ok' ? 5 : 0) + q / 20) * (1 + Math.min(this.streak, 20) * 0.05));
    this.score += pts;
    const st = this.segStats[Math.max(0, this.segIdx)];
    st.strokes++; st.pSum += dev.power; st.spmSum += dev.spm; if (inZone) st.inZone++; if (pz === 'ok') st.powerOk++;
    this.strokeLog.push({ t: this.elapsed, p: dev.power, spm: dev.spm, q: fresh ? q : null, inZone, dr: dev.drive, rc: dev.recovery,
      seg: this.plan.segs[Math.max(0, this.segIdx)].kind,
      c: fresh ? resample(a.raw, 24).map((v) => Math.round(v)) : null, is: fresh ? a.issues : null });
    if (fresh && (!this.bestCurve || a.score > this.bestCurve.score)) this.bestCurve = a;
    // Zuglänge aus Energie pro Zug schätzen (für die feste Soll-Kurve)
    if (fresh && dev.power > 5 && dev.spm > 8) {
      const meanF = a.raw.reduce((x, y) => x + y, 0) / a.raw.length;
      const len = clamp((dev.power * 60 / dev.spm) / meanF, 0.6, 2.2);
      this.strokeLen = this.strokeLen ? this.strokeLen * 0.85 + len * 0.15 : len;
    }
    const rushed = dev.drive > 0 && dev.recovery > 0 && dev.recovery < 1.4 * dev.drive;
    this.recent.push({ pz, sz, issues: fresh ? a.issues : null, q: fresh ? q : null, rushed });
    if (this.recent.length > 6) this.recent.shift();
    this.coach();
  },

  /** Sprach-Coach: höchstens alle 20 s ein Hinweis, nur bei wiederkehrenden Themen. */
  coach() {
    const t = now(), c = this.cue, r = this.recent.slice(-5);
    if (r.length < 4 || t - c.at < 20000) return;
    const seg = this.currentTarget().seg;
    const count = (f) => r.filter(f).length;
    const pick = (key, list) => { c.n[key] = (c.n[key] || 0) + 1; return list[(c.n[key] - 1) % list.length]; };
    let key = null, text = null;
    // Warm-up/Cooldown: kein Antreiben, nur ruhige Hinweise – und immer im freundlichen Ton
    const easy = ['warm', 'cool'].includes(seg.kind);
    const ph = easy ? PHRASES.nett : P();
    // 1. Zielbereich
    if (!easy && count((x) => x.pz === 'low') >= 4) { key = 'pLow'; text = pick(key, ph.pLow(seg)); }
    else if (!easy && count((x) => x.sz === 'low') >= 4) { key = 'sLow'; text = pick(key, ph.sLow(seg)); }
    else if (count((x) => x.sz === 'high') >= 4) { key = 'sHigh'; text = pick(key, easy ? [`Ganz ruhig, kein Stress. Zugrate etwa ${seg.spm}.`] : ph.sHigh(seg)); }
    else if (count((x) => x.pz === 'high') >= 4) { key = 'pHigh'; text = pick(key, easy ? [seg.kind === 'warm' ? 'Langsam anfangen. Das ist noch das Warm-up.' : 'Locker ausrudern, nicht mehr drücken.'] : ph.pHigh(seg)); }
    // 2. Technik
    if (!key) {
      const cnt = {};
      r.forEach((x) => { (x.issues || []).forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)); if (x.rushed) cnt.rushed = (cnt.rushed || 0) + 1; });
      // Hinweise, die nach „mehr Kraft“ klingen: nicht im Warm-up/Cooldown und nicht, wenn die Leistung schon im Ziel oder darüber ist
      const PRESSURE = ['startSlow', 'latePeak', 'armsEarly', 'earlyDrop'];
      const powerOk = r.filter((x) => x.pz !== 'low').length >= 4;
      if (easy || powerOk) PRESSURE.forEach((k) => delete cnt[k]);
      const top = Object.entries(cnt).sort((p, q) => q[1] - p[1])[0];
      if (top && top[1] >= 3) { key = top[0]; text = pick(key, ph.issue(key)); }
    }
    // 3. Lob
    if (!key) {
      const qs = r.map((x) => x.q).filter((x) => x != null);
      if (qs.length >= 4 && qs.every((x) => x >= 85) && r.every((x) => x.pz === 'ok') && t - c.goodAt > 120000) {
        key = 'good'; text = pick(key, ph.good()); c.goodAt = t;
      }
    }
    if (key && voice.hint(text)) { c.at = t; c.key = key; }
  },

  onCurve(a) {
    $('quality').innerHTML = `${a.score}<small> / 100 Technik</small>`;
    $('tip').innerHTML = a.issues.length ? ISSUES[a.issues[0]].text
      : a.score >= 80 ? '<span style="color:var(--ok);font-weight:700">Saubere Kurvenform</span> – Beine, Rücken und Arme arbeiten gut zusammen. Genau so weiter!'
      : 'Kein grober Fehler, aber die Form weicht noch vom Soll ab – vergleiche deine Kurve mit der gestrichelten Soll-Kurve.';
    // häufigstes Thema der letzten 10 Züge
    const cnt = {};
    forces.analyses.slice(-10).forEach((x) => x && x.issues.forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)));
    const top = Object.entries(cnt).sort((p, q) => q[1] - p[1])[0];
    $('focus').textContent = top && top[1] >= 3 ? `Technik-Fokus (${top[1]} der letzten 10 Züge): ${ISSUES[top[0]].short}` : '';
  },

  banner(text) {
    const b = $('banner');
    b.textContent = text; b.style.opacity = 1;
    clearTimeout(this._bt); this._bt = setTimeout(() => (b.style.opacity = 0), 3500);
  },

  finish(aborted) {
    if (this.finished) return;
    this.finished = true; this.active = false; metro.stop(); awake.off();
    voice.say(this.test && this.test.result ? P().testEnd(this.test.result.map) : aborted ? P().aborted() : P().finish());
    showResult(aborted);
  },
};

// ------------------------------------------------------------------ Leistungstest: Bereiche & Verlauf
/** Trainingsbereiche in % der Maximalleistung (MAP) aus dem Stufentest. */
const ZONES = [
  ['1', 'Regeneration', 0, 0.5, 'ganz locker, ausrudern'],
  ['2', 'Grundlage', 0.5, 0.65, 'lange Einheiten, Unterhaltung möglich – Großteil des Trainings'],
  ['3', 'Tempo', 0.65, 0.75, 'zügig, ganze Sätze werden schwer'],
  ['4', 'Schwelle', 0.75, 0.85, 'hart, 2–4 × 8–10 min'],
  ['5', 'VO₂max', 0.85, 1.0, 'sehr hart, 4–6 × 3 min'],
  ['6', 'Anaerob', 1.0, 1.5, 'Sprints 20–40 s'],
];
function tests() { return store.get('tests', []); }
function zoneTable(map) {
  return `<table><tr><th>Bereich</th><th>Watt</th><th>Wofür</th></tr>` + ZONES.map(([n, name, a, b, what]) =>
    `<tr><td><b>${n}</b> ${name}</td><td>${n === '1' ? 'bis ' + Math.round(map * b) : n === '6' ? 'über ' + Math.round(map * a) : Math.round(map * a) + '–' + Math.round(map * b)} W</td><td>${what}</td></tr>`).join('') + '</table>';
}
function testTrend() {
  const t = tests();
  if (!t.length) return '';
  const rows = t.slice(0, 6).map((x, i) => {
    const prev = t[i + 1];
    const d = prev ? x.map - prev.map : null;
    return `<tr><td>${new Date(x.date).toLocaleDateString('de-DE')}</td><td><b>${x.map} W</b></td><td>${x.ftp} W</td><td>${d == null ? '' : (d >= 0 ? '+' : '') + d + ' W'}</td></tr>`;
  }).join('');
  return `<table><tr><th>Test</th><th>Maximalleistung</th><th>Schwelle (geschätzt)</th><th>Veränderung</th></tr>${rows}</table>`;
}

// ------------------------------------------------------------------ Bildschirm wach halten
/** Während des Trainings darf der Bildschirm nicht dunkel werden und der Mac nicht schlafen:
 *  1) Wake-Lock-API des Browsers, 2) zusätzlich hält der lokale Server den Mac per `caffeinate` wach. */
const awake = {
  lock: null, timer: null,
  async on() {
    clearInterval(this.timer);
    const ping = () => { try { fetch('/awake?s=150', { cache: 'no-store' }).catch(() => {}); } catch { /* kein Server */ } };
    ping(); this.timer = setInterval(ping, 60000);
    await this.request();
  },
  async request() {
    try {
      if ('wakeLock' in navigator && !this.lock && document.visibilityState === 'visible') {
        this.lock = await navigator.wakeLock.request('screen');
        this.lock.addEventListener('release', () => { this.lock = null; });
      }
    } catch (e) { console.warn('Wake Lock nicht möglich', e); }
  },
  off() {
    clearInterval(this.timer); this.timer = null;
    try { fetch('/awake?s=0', { cache: 'no-store' }).catch(() => {}); } catch { /* kein Server */ }
    if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; }
  },
};
// beim Zurückwechseln in den Tab neu anfordern (der Browser gibt die Sperre beim Verstecken frei)
document.addEventListener('visibilitychange', () => { if (awake.timer && document.visibilityState === 'visible') awake.request(); });

// ------------------------------------------------------------------ Historie
function history() { return store.get('history', []); }
function bestRun(key) {
  const runs = history().filter((r) => r.key === key && r.complete && r.track && r.track.length > 2);
  if (!runs.length) return null;
  return runs.sort((a, b) => (key.startsWith('dist') ? a.secs - b.secs : b.dist - a.dist))[0];
}
function ghostDistAt(run, t) {
  const tr = run.track;
  if (t <= 0) return 0;
  for (let i = 1; i < tr.length; i++) {
    if (t <= tr[i][0]) { const [t0, d0] = tr[i - 1], [t1, d1] = tr[i]; return d0 + ((d1 - d0) * (t - t0)) / Math.max(0.01, t1 - t0); }
  }
  return tr[tr.length - 1][1];
}

// ------------------------------------------------------------------ Zeichnen: Szene
const scene = { cv: null, ctx: null, w: 0, h: 0, dpr: 1 };
const force = { cv: null, ctx: null, w: 0, h: 0, hoverX: null, showIdeal: true, showZones: true, showPrev: false };

function resizeCanvases() {
  for (const o of pacer.show ? [scene, force, pacer] : [scene, force]) {
    const r = o.cv.getBoundingClientRect();
    o.dpr = window.devicePixelRatio || 1;
    o.w = Math.max(10, r.width); o.h = Math.max(10, r.height);
    o.cv.width = Math.round(o.w * o.dpr); o.cv.height = Math.round(o.h * o.dpr);
    o.ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
  }
  drawForce();
}

function drawBoat(ctx, x, y, ppm, color, ghost, phi, label) {
  const L = 8 * ppm, B = Math.max(6, 0.55 * ppm * 1.6);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = ghost ? 0.55 : 1;
  // Ruder
  const drive = 0.36;
  const a = phi < drive ? -0.75 + (phi / drive) * 1.5 : 0.75 - ((phi - drive) / (1 - drive)) * 1.5;
  const inWater = phi < drive;
  const oarLen = 3.2 * ppm;
  ctx.strokeStyle = ghost ? color : '#d8e4ef'; ctx.lineWidth = Math.max(2, ppm * 0.12); ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const ex = Math.sin(a) * oarLen * -1, ey = side * Math.cos(a) * oarLen;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = ghost ? color : '#f2f6fa';
    ctx.beginPath(); ctx.ellipse(ex, ey, ppm * 0.5, ppm * 0.18, a, 0, Math.PI * 2); ctx.fill();
    if (inWater && !ghost) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(ex + ppm * 0.5, ey, ppm * 0.35, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Rumpf
  ctx.fillStyle = color;
  if (ghost) { ctx.setLineDash([6, 5]); ctx.strokeStyle = color; ctx.lineWidth = 2; }
  ctx.beginPath();
  ctx.moveTo(L * 0.55, 0);
  ctx.quadraticCurveTo(L * 0.1, -B, -L * 0.45, -B * 0.35);
  ctx.lineTo(-L * 0.45, B * 0.35);
  ctx.quadraticCurveTo(L * 0.1, B, L * 0.55, 0);
  ctx.closePath();
  ghost ? (ctx.globalAlpha = 0.28, ctx.fill(), ctx.globalAlpha = 0.8, ctx.stroke()) : ctx.fill();
  ctx.setLineDash([]);
  // Ruderer
  ctx.globalAlpha = ghost ? 0.6 : 1;
  ctx.fillStyle = ghost ? '#ffffff' : '#0b1420';
  const seat = inWater ? -0.6 + (phi / drive) * 1.0 : 0.4 - ((phi - drive) / (1 - drive)) * 1.0;
  ctx.beginPath(); ctx.arc(-seat * ppm * 0.6, 0, Math.max(4, ppm * 0.38), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (label) {
    ctx.save(); ctx.font = '600 14px system-ui'; ctx.fillStyle = ghost ? color : '#fff'; ctx.textAlign = 'center';
    ctx.globalAlpha = ghost ? 0.9 : 1;
    ctx.fillText(label, x, y - B - 3.6 * ppm * 0.5 - 6); ctx.restore();
  }
}

function drawScene() {
  const { ctx, w, h } = scene;
  if (!w) return;
  const g = game;
  const seg = g.plan ? g.plan.segs[segAt(g.plan, g.planTime())] : null;
  const me = g.dispDist;
  // Alle Boote sammeln, damit die Kamera sie zeigen kann
  const lanes = g.bestGhost ? [0.24, 0.5, 0.76] : [0.33, 0.67];
  const laneY = (i) => h * lanes[i];
  const items = [];
  if (g.plan) {
    if (g.bestGhost) items.push({ d: ghostDistAt(g.bestGhost, g.elapsed), y: laneY(0), color: '#c792ff', name: 'Bestleistung' });
    items.push({ d: coachDistAt(g.plan, g.elapsed), y: laneY(g.bestGhost ? 1 : 0), color: '#7fd4ff', name: 'Coach' });
  }
  // Automatischer Zoom: normal 45 m sichtbar, bei großem Abstand so weit raus, dass alle Boote passen
  const t = now(), dt = Math.min(0.1, (t - (scene.lastT || t)) / 1000); scene.lastT = t;
  const basePpm = clamp(w / 45, 8, 40), margin = 7, pad = 30;
  const ds = [me, ...items.map((it) => it.d)];
  const dMin = Math.min(...ds) - margin, dMax = Math.max(...ds) + margin;
  const fitsNormally = me - (w * 0.38) / basePpm <= dMin && me + (w * 0.62) / basePpm >= dMax;
  const targetPpm = fitsNormally ? basePpm : Math.min(basePpm, (w - 2 * pad) / (dMax - dMin));
  const targetLeft = fitsNormally ? me - (w * 0.38) / targetPpm : (dMin + dMax) / 2 - w / (2 * targetPpm);
  if (!scene.ppm || !Number.isFinite(scene.left) || g.elapsed < 0.5) { scene.ppm = targetPpm; scene.left = targetLeft; }
  const k = Math.min(1, dt * 2.5);
  scene.ppm += (targetPpm - scene.ppm) * k;
  scene.left += (targetLeft - scene.left) * k;
  const ppm = scene.ppm;
  const toX = (d) => (d - scene.left) * ppm;
  const camX = toX(me);
  const zoomed = ppm < basePpm * 0.95;

  // Wasser
  const grd = ctx.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#0d3a5c'); grd.addColorStop(1, '#072540');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
  if (seg && seg.kind === 'sprint') { ctx.fillStyle = 'rgba(255,176,32,0.12)'; ctx.fillRect(0, 0, w, h); }

  // Wellen (bewegen sich mit der eigenen Strecke)
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 2;
  const sp = Math.max(24, 3 * ppm);
  for (let row = 0; row < 9; row++) {
    const y = (h * (row + 0.5)) / 9, off = ((me * ppm + row * 37) % sp);
    for (let x = -off; x < w + sp; x += sp) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sp * 0.25, y - 4, x + sp * 0.5, y); ctx.stroke();
    }
  }
  // Bahnen
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.setLineDash([2, 10]);
  for (let i = 0; i < lanes.length - 1; i++) { const y = h * (lanes[i] + lanes[i + 1]) / 2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.setLineDash([]);

  // Distanzmarken
  ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
  const step = [10, 50, 100, 250, 500, 1000].find((st) => st * ppm >= 14) || 1000, bigStep = step * 5;
  const d0 = Math.floor(scene.left / step) * step, d1 = scene.left + w / ppm;
  for (let d = Math.max(0, d0); d <= d1; d += step) {
    const x = toX(d), big = d % bigStep === 0;
    ctx.fillStyle = big ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.18)';
    ctx.fillRect(x - 1, h - (big ? 26 : 14), 2, big ? 26 : 14);
    if (big) {
      const lbl = g.mode === 'dist' ? Math.max(0, g.amount - d) + ' m' : d + ' m';
      ctx.fillText(lbl, x, h - 32);
      // Bojen
      for (const ly of [0.06, 0.94]) { ctx.fillStyle = d % (bigStep * 2) === 0 ? '#ff7a45' : '#ffd166'; ctx.beginPath(); ctx.arc(x, h * ly, 5, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // Ziellinie
  if (g.mode === 'dist' && g.plan) {
    const x = toX(g.amount);
    if (x > -20 && x < w + 20) {
      for (let y = 0; y < h; y += 16) { ctx.fillStyle = (y / 16) % 2 ? '#fff' : '#000'; ctx.fillRect(x - 6, y, 12, 16); }
    }
  }
  if (!g.plan) return;

  // Boote (beim Herauszoomen nicht kleiner als gut erkennbar)
  const bs = Math.max(ppm, Math.min(basePpm, 9));
  if (zoomed) {
    ctx.save(); ctx.font = '600 13px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText(`Ansicht: ${Math.round(w / ppm)} m (herausgezoomt)`, 14, 22); ctx.restore();
  }
  for (const it of items) {
    const x = toX(it.d), diff = it.d - me;
    const lbl = `${it.name} ${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(0)} m`;
    if (x < -4 * bs || x > w + 4 * bs) {
      // außerhalb: Pfeil am Rand
      const ax = x < 0 ? 18 : w - 18;
      ctx.fillStyle = it.color; ctx.globalAlpha = 0.85;
      ctx.beginPath();
      if (x < 0) { ctx.moveTo(ax - 10, it.y); ctx.lineTo(ax + 6, it.y - 10); ctx.lineTo(ax + 6, it.y + 10); }
      else { ctx.moveTo(ax + 10, it.y); ctx.lineTo(ax - 6, it.y - 10); ctx.lineTo(ax - 6, it.y + 10); }
      ctx.fill(); ctx.globalAlpha = 1;
      ctx.font = '600 14px system-ui'; ctx.textAlign = x < 0 ? 'left' : 'right';
      ctx.fillText(lbl, x < 0 ? 32 : w - 32, it.y + 5);
    } else {
      const coachPhi = (g.elapsed * (seg ? seg.spm : 20) / 60) % 1;
      drawBoat(ctx, x, it.y, bs, it.color, true, coachPhi, lbl);
    }
  }
  drawBoat(ctx, camX, laneY(lanes.length - 1), bs, '#ffb020', false, g.phi, 'Du');
}

// ------------------------------------------------------------------ Zeichnen: Kraftkurve
const REGIONS = [
  { key: 'beine', name: 'Beine', a: 0, b: 0.45, color: 'rgba(74,140,255,0.10)' },
  { key: 'ruecken', name: 'Rücken', a: 0.45, b: 0.75, color: 'rgba(34,184,166,0.10)' },
  { key: 'arme', name: 'Arme', a: 0.75, b: 1, color: 'rgba(154,123,255,0.10)' },
];

function drawCurveInto(o, curves, opts) {
  const { ctx, w, h } = o;
  if (!w) return;
  ctx.clearRect(0, 0, w, h);
  const L = 46, R = 12, T = 22, B = 26, pw = w - L - R, ph = h - T - B;
  const cur = curves[curves.length - 1];
  const tp = opts.ideal && opts.targetPeak > 0 ? opts.targetPeak : null;
  const maxF = Math.max(50, tp || 0, ...curves.flat()) * 1.15;
  const X = (x) => L + x * pw, Y = (f) => T + ph - (f / maxF) * ph;
  const an = cur ? analyzeCurve(cur) : null;
  const issueRegion = an && an.issues.length ? ISSUES[an.issues[0]].region : null;

  if (opts.zones) {
    for (const r of REGIONS) {
      ctx.fillStyle = issueRegion === r.key ? 'rgba(255,93,93,0.18)' : r.color;
      ctx.fillRect(X(r.a), T, X(r.b) - X(r.a), ph);
      ctx.fillStyle = issueRegion === r.key ? '#ff8a8a' : 'rgba(255,255,255,0.55)';
      ctx.font = '600 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(r.name + (issueRegion === r.key ? ' ⚠' : ''), (X(r.a) + X(r.b)) / 2, T - 7);
    }
  }
  // Achsen
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '12px system-ui'; ctx.textAlign = 'right';
  const step = maxF > 600 ? 200 : maxF > 300 ? 100 : 50;
  for (let f = 0; f <= maxF; f += step) { ctx.beginPath(); ctx.moveTo(L, Y(f)); ctx.lineTo(w - R, Y(f)); ctx.stroke(); ctx.fillText(f + ' N', L - 6, Y(f) + 4); }
  ctx.textAlign = 'center';
  for (const x of [0, 0.25, 0.5, 0.75, 1]) ctx.fillText(Math.round(x * 100) + ' %', X(x), h - 8);

  if (!cur) {
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '15px system-ui';
    ctx.fillText('Noch kein Zug – die Kurve erscheint nach jedem Zug', L + pw / 2, T + ph / 2);
    return;
  }
  const line = (arr) => {
    const s = smooth(arr);
    ctx.beginPath();
    s.forEach((f, i) => { const x = X(i / (s.length - 1)), y = Y(f); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  };
  if (opts.prev) {
    curves.slice(0, -1).slice(-3).forEach((c, i, arr) => {
      ctx.strokeStyle = `rgba(255,255,255,${0.12 + 0.1 * (i / Math.max(1, arr.length - 1))})`; ctx.lineWidth = 2; line(c); ctx.stroke();
    });
  }
  // aktueller Zug
  const peak = Math.max(...smooth(cur));
  line(cur); ctx.lineTo(X(1), Y(0)); ctx.lineTo(X(0), Y(0)); ctx.closePath();
  const gr = ctx.createLinearGradient(0, T, 0, T + ph);
  gr.addColorStop(0, 'rgba(255,176,32,0.55)'); gr.addColorStop(1, 'rgba(255,176,32,0.05)');
  ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 3; line(cur); ctx.stroke();
  // Zielkurve
  if (opts.ideal) {
    ctx.setLineDash([7, 6]); ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 2.5; ctx.beginPath();
    const ip = tp || peak;
    for (let i = 0; i <= 60; i++) { const x = i / 60, y = Y(ip * idealAt(x)); i ? ctx.lineTo(X(x), y) : ctx.moveTo(X(x), y); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#7fd4ff'; ctx.textAlign = 'left'; ctx.font = '600 12px system-ui';
    ctx.fillText('Soll', X(0.4) + 6, Y(ip) - 6);
  }
  // Spitze markieren
  if (an) {
    const px = X(an.peakPos);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, Y(peak), 4, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center'; ctx.font = '600 12px system-ui';
    ctx.fillText(`Spitze ${Math.round(peak)} N bei ${Math.round(an.peakPos * 100)} %`, clamp(px, L + 70, w - R - 70), Y(peak) - 10);
  }
  // Maus/Finger: Wert anzeigen
  if (o.hoverX != null && o.hoverX >= 0 && o.hoverX <= 1) {
    const s = smooth(cur), i = Math.round(o.hoverX * (s.length - 1)), x = X(i / (s.length - 1));
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke();
    const r = REGIONS.find((q) => o.hoverX >= q.a && o.hoverX <= q.b) || REGIONS[0];
    const txt = `${Math.round(s[i])} N · ${r.name}` + (opts.ideal ? ` · Soll ${Math.round((tp || peak) * idealAt(i / (s.length - 1)))} N` : '');
    ctx.font = '600 13px system-ui'; const tw = ctx.measureText(txt).width + 16;
    const bx = clamp(x - tw / 2, L, w - R - tw);
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx, T + 4, tw, 24);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(txt, bx + 8, T + 21);
  }
}

function drawForce() {
  if (!force.ctx) return;
  let targetPeak = null;
  if (game.active && game.plan) {
    const tg = game.currentTarget();
    targetPeak = (tg.watt * 60 / tg.spm) / ((game.strokeLen || 1.2) * IDEAL_MEAN);
  }
  drawCurveInto(force, forces.list, { ideal: force.showIdeal, zones: force.showZones, prev: force.showPrev, targetPeak });
}

// ------------------------------------------------------------------ Anzeige aktualisieren
function buildTimeline(el, plan) {
  el.innerHTML = '';
  for (const s of plan.segs) {
    const d = document.createElement('div');
    d.style.flex = `${s.dur} 0 0`;
    d.style.background = css('--' + (s.kind === 'work' || s.kind === 'step' ? 'sprint' : s.kind));
    if (s.kind === 'work') d.style.opacity = 0.7;
    if (s.kind === 'step') d.style.opacity = 0.35 + 0.65 * Math.min(1, s.n / 15);
    d.title = `${s.label}: ${fmtTime(s.dur)} · ${s.watt} W · ${s.spm}/min`;
    d.style.borderRight = '1px solid #0006';
    el.appendChild(d);
  }
}

function updateHud() {
  const g = game;
  if (!g.plan) return;
  const pt = g.planTime(), si = segAt(g.plan, pt), seg = g.plan.segs[si], next = g.plan.segs[si + 1];
  $('phase-name').textContent = seg.label;
  const segLeft = g.mode === 'dist' ? null : seg.start + seg.dur - pt;
  const left = g.mode === 'dist' ? `noch ${Math.max(0, Math.round(seg.d0 + seg.v * seg.dur - coachDistAt(g.plan, pt)))} m` : `noch ${fmtTime(segLeft)}`;
  $('phase-next').textContent = `${left}` + (next ? ` · danach: ${next.label} (${next.watt} W)` : ' · danach: Ziel!');
  const { pz, sz } = g.zone();
  let zt = 'im Ziel', zc = 'ok';
  const easySeg = ['warm', 'cool'].includes(seg.kind);
  if (easySeg) zt = seg.kind === 'warm' ? 'locker einrudern' : 'locker ausrudern';
  if (!g.started) { zt = 'bereit'; zc = ''; }
  else if (pz === 'low') { zt = 'mehr Druck'; zc = 'low'; }
  else if (sz === 'low') { zt = 'Schlagzahl rauf'; zc = 'low'; }
  else if (sz === 'high') { zt = 'ruhiger, länger gleiten'; zc = 'high'; }
  else if (pz === 'high') { zt = 'etwas lockerer'; zc = 'high'; }
  $('target').innerHTML = `${easySeg ? 'Richtwert' : 'Ziel'}: ${easySeg ? 'ca. ' : ''}${seg.watt} W · ${seg.spm}/min <span class="muted" style="font-weight:600">(${fmtPace(seg.watt)} /500 m)</span><span class="zone ${zc}">${zt}</span>`;
  const frac = g.mode === 'dist' ? clamp(g.dispDist / g.amount, 0, 1) : clamp(g.elapsed / g.plan.total, 0, 1);
  const tl = $('timeline');
  $('timeline-marker').style.left = `calc(${frac * 100}% - 2px)`;
  tl.style.width = '100%';

  const active = now() - dev.lastActivity < 6000;
  const p = active ? (g.pSmooth || dev.power) : 0;
  $('m-time').textContent = g.mode === 'time' ? fmtTime(Math.max(0, g.plan.total - g.elapsed)) : fmtTime(g.elapsed);
  $('m-dist').textContent = g.mode === 'dist' ? fmtDist(Math.max(0, g.amount - g.dispDist)) : fmtDist(g.dispDist);
  $('m-power').textContent = Math.round(p) + ' W';
  $('m-pace').textContent = fmtPace(p);
  $('m-spm').textContent = active ? Math.round(dev.spm) : 0;
  $('m-strokes').textContent = g.strokeLog.length;
  $('m-kcal').textContent = Math.round(g.kcal);
  $('score').innerHTML = `${g.score}<small>Punkte${g.streak >= 3 ? ` · Serie ${g.streak}` : ''}</small>`;
}

// ------------------------------------------------------------------ Taktanzeige (große Ruderfigur)
const pacer = { cv: null, ctx: null, w: 0, h: 0, show: true, flash: -1 };
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Körperhaltung im Zyklus: Beine → Rücken → Arme im Zug, umgekehrt in der Erholung. */
function strokePose(p) {
  const D = 1 / 3; // Zug : Erholung ≈ 1 : 2
  if (p < D) {
    const u = p / D;
    return { drive: true, u, L: ease(u / 0.6), B: ease((u - 0.3) / 0.5), A: ease((u - 0.6) / 0.4) };
  }
  const u = (p - D) / (1 - D);
  return { drive: false, u, A: 1 - ease(u / 0.25), B: 1 - ease((u - 0.1) / 0.35), L: 1 - ease((u - 0.3) / 0.7) };
}
function drawRower(ctx, x0, y0, k, pose, active) {
  // Rudergerät: Schiene, Fußbrett rechts, Tank ganz rechts
  const foot = { x: x0 + 1.55 * k, y: y0 - 0.12 * k };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#5c6f86'; ctx.lineWidth = 0.05 * k;
  ctx.beginPath(); ctx.moveTo(x0 - 0.15 * k, y0 + 0.08 * k); ctx.lineTo(x0 + 1.75 * k, y0 + 0.08 * k); ctx.stroke();
  ctx.fillStyle = '#2c4a66'; ctx.beginPath(); ctx.arc(x0 + 1.95 * k, y0 - 0.15 * k, 0.28 * k, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7fd4ff55'; ctx.lineWidth = 0.03 * k; ctx.beginPath(); ctx.arc(x0 + 1.95 * k, y0 - 0.15 * k, 0.2 * k, 0, Math.PI * 2); ctx.stroke();
  // Sitz: L = 0 an der Auslage (nah am Fußbrett), 1 am Ende (Beine gestreckt)
  const T = 0.5, S = 0.5, dMin = 0.42, dMax = 0.97;
  const hip = { x: foot.x - (dMin + pose.L * (dMax - dMin)) * k, y: y0 - 0.12 * k };
  ctx.fillStyle = '#8ea2b8'; ctx.fillRect(hip.x - 0.14 * k, y0 - 0.08 * k, 0.28 * k, 0.08 * k);
  // Knie (Kreisschnitt, nach oben)
  const dx = foot.x - hip.x, dy = foot.y - hip.y, d = Math.min(Math.hypot(dx, dy), (T + S) * k * 0.999);
  const a = Math.atan2(dy, dx), alpha = Math.acos(clamp((T * T * k * k + d * d - S * S * k * k) / (2 * T * k * d), -1, 1));
  const knee = { x: hip.x + T * k * Math.cos(a - alpha), y: hip.y + T * k * Math.sin(a - alpha) };
  // Oberkörper: vorgelehnt an der Auslage, leicht zurück am Ende
  const ang = ((30 - pose.B * 52) * Math.PI) / 180, tor = 0.62 * k;
  const sh = { x: hip.x + tor * Math.sin(ang), y: hip.y - tor * Math.cos(ang) };
  // Hände: gestreckt Richtung Fußbrett, am Ende am Bauch
  const reach = 0.62 * k;
  const hand = { x: sh.x + reach * (1 - pose.A) + 0.18 * k * pose.A, y: sh.y + 0.2 * k + 0.08 * k * pose.A };
  const elbow = { x: (sh.x + hand.x) / 2 - 0.12 * k * pose.A, y: (sh.y + hand.y) / 2 + 0.16 * k * pose.A };
  // Seil zum Tank
  ctx.strokeStyle = '#7fd4ff88'; ctx.lineWidth = 0.02 * k;
  ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(x0 + 1.72 * k, y0 - 0.2 * k); ctx.stroke();
  const col = (part) => (active === part ? css('--sprint') : '#dce6f0');
  const seg = (pts, c, wd) => { ctx.strokeStyle = c; ctx.lineWidth = wd * k; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); pts.slice(1).forEach((q) => ctx.lineTo(q.x, q.y)); ctx.stroke(); };
  seg([hip, knee, foot], col('legs'), 0.1);
  seg([hip, sh], col('back'), 0.13);
  seg([sh, elbow, hand], col('arms'), 0.075);
  ctx.fillStyle = '#dce6f0'; ctx.beginPath(); ctx.arc(sh.x + 0.05 * k * Math.sin(ang), sh.y - 0.17 * k, 0.12 * k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8ea2b8'; ctx.fillRect(hand.x - 0.03 * k, hand.y - 0.09 * k, 0.06 * k, 0.18 * k); // Griff
}
function drawPacer() {
  const o = pacer; if (!o.show || !o.ctx) return;
  const ctx = o.ctx, w = o.w, h = o.h;
  ctx.clearRect(0, 0, w, h);
  const ph = game.started && !game.paused ? metro.phase() : null;
  const tg = game.plan ? game.currentTarget() : { spm: 20 };
  const pose = ph ? strokePose(ph.p) : { drive: false, u: 0, L: 0, B: 0, A: 0 };
  // aktiver Körperteil passend zur Kraftkurve (Beine · Rücken · Arme)
  let active = null;
  if (ph && pose.drive) active = pose.u < 0.45 ? 'legs' : pose.u < 0.75 ? 'back' : 'arms';
  // Figur links
  const k = Math.min(h / 1.35, w * 0.14);
  const figW = 2.75 * k;
  drawRower(ctx, 0.35 * k, h * 0.5 + 0.55 * k, k, pose, active);
  // Mitte: große Ansage + Fortschrittsbalken über den ganzen Zyklus
  const x1 = figW + 20, x2 = w - Math.max(170, w * 0.2);
  const bw = Math.max(80, x2 - x1);
  const big = Math.min(h * 0.38, bw / 5);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  if (!ph) {
    ctx.fillStyle = '#8ea2b8'; ctx.font = `800 ${big * 0.7}px system-ui`;
    ctx.fillText(game.started ? 'Pause' : 'Bereit – der erste Zug startet', x1, h * 0.35);
  } else {
    const word = pose.drive ? ['ZUG!', 'Beine', 'Rücken', 'Arme'][active === 'legs' ? 1 : active === 'back' ? 2 : 3] : 'vor …';
    ctx.fillStyle = pose.drive ? css('--sprint') : '#8ea2b8';
    ctx.font = `900 ${big}px system-ui`;
    ctx.fillText(pose.drive && pose.u < 0.2 ? 'ZUG!' : word, x1, h * 0.35);
  }
  // Balken: erstes Drittel = Zug, Rest = Erholung; Kugel läuft mit
  const by = h * 0.75, bh = Math.max(14, h * 0.12);
  const D = 1 / 3;
  ctx.fillStyle = '#ffb02033'; ctx.fillRect(x1, by - bh / 2, bw * D, bh);
  ctx.fillStyle = '#22b8a622'; ctx.fillRect(x1 + bw * D, by - bh / 2, bw * (1 - D), bh);
  ctx.fillStyle = '#8ea2b8'; ctx.font = `600 ${Math.max(12, bh * 0.75)}px system-ui`; ctx.textBaseline = 'bottom';
  ctx.fillText('Zug', x1 + 6, by - bh / 2 - 4);
  ctx.fillText('ruhig vorrollen', x1 + bw * D + 6, by - bh / 2 - 4);
  if (ph) {
    const bx = x1 + bw * ph.p;
    ctx.fillStyle = pose.drive ? css('--sprint') : css('--base');
    ctx.beginPath(); ctx.arc(bx, by, bh * 0.95, 0, Math.PI * 2); ctx.fill();
    // Schlag-Blitz an der Auslage
    if (ph.p < 0.08) { ctx.globalAlpha = 1 - ph.p / 0.08; ctx.strokeStyle = css('--sprint'); ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6); ctx.globalAlpha = 1; }
  }
  // rechts: Takt und eigene Zugrate
  const xr = w - Math.max(160, w * 0.19);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const sz = Math.min(h * 0.34, 72);
  ctx.fillStyle = '#8ea2b8'; ctx.font = `600 ${sz * 0.32}px system-ui`;
  ctx.fillText('Takt', xr, h * 0.2);
  ctx.fillStyle = '#eef3f8'; ctx.font = `800 ${sz}px system-ui`;
  ctx.fillText(String(tg.spm), xr, h * 0.2 + sz);
  const mine = Math.round(dev.spm || 0), diff = mine - tg.spm;
  const ok = Math.abs(diff) <= 2;
  ctx.fillStyle = '#8ea2b8'; ctx.font = `600 ${sz * 0.32}px system-ui`;
  ctx.fillText('Du', xr, h * 0.2 + sz * 1.45);
  ctx.fillStyle = !mine ? '#8ea2b8' : ok ? css('--ok') : css('--sprint');
  ctx.font = `800 ${sz * 0.8}px system-ui`;
  ctx.fillText(mine ? `${mine} ${ok ? '✓' : diff < 0 ? '↑' : '↓'}` : '–', xr, h * 0.2 + sz * 2.25);
}

function loop() {
  if (game.active) {
    game.tick();
    if (game.active) { updateHud(); drawScene(); drawPacer(); }
  }
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ Ergebnis
function showResult(aborted) {
  const g = game;
  $('game').classList.add('hidden'); $('result').classList.remove('hidden');
  const strokes = g.strokeLog;
  const avgP = strokes.length ? strokes.reduce((s, x) => s + x.p, 0) / strokes.length : 0;
  const avgSpm = strokes.length ? strokes.reduce((s, x) => s + x.spm, 0) / strokes.length : 0;
  const qs = strokes.filter((x) => x.q != null).map((x) => x.q);
  const avgQ = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : null;
  const inZone = strokes.length ? (100 * strokes.filter((x) => x.inZone).length) / strokes.length : 0;
  const dist = g.dispDist, secs = g.elapsed;
  $('result-title').textContent = aborted ? 'Training beendet' : 'Geschafft!';
  const tr = g.test && g.test.result, rt = $('result-test');
  rt.classList.toggle('hidden', !tr);
  if (g.test) $('result-title').textContent = tr ? `Leistungstest: ${tr.map} W` : 'Leistungstest abgebrochen (zu früh – erst ab Stufe 2 auswertbar)';
  if (tr) {
    const prev = tests()[0];
    const delta = prev ? tr.map - prev.map : null;
    rt.innerHTML = `<h2>Dein Ergebnis</h2>
      <div class="grid">
        <div class="m"><label>Maximalleistung (MAP)</label><div>${tr.map} W</div></div>
        <div class="m"><label>Schwelle (geschätzt)</label><div>${tr.ftp} W</div></div>
        <div class="m"><label>Stufen geschafft</label><div>${tr.done}</div></div>
        <div class="m"><label>Spitze (1 Zug)</label><div>${Math.round(tr.peak)} W</div></div>
        <div class="m"><label>Max. Zugrate</label><div>${Math.round(tr.maxSpm)}</div></div>
        <div class="m"><label>Seit letztem Test</label><div>${delta == null ? 'erster Test' : (delta >= 0 ? '+' : '') + delta + ' W'}</div></div>
      </div>
      <p><b>Maximalleistung</b> = die höchste Stufe, die du gehalten hast (anteilig für die angefangene Minute). Die <b>Schwelle</b> (≈ 75 %) ist die Leistung, die du etwa eine Stunde lang durchhalten könntest. Daraus ergeben sich deine Trainingsbereiche:</p>
      ${zoneTable(tr.map)}
      <p class="muted" style="font-size:14px">Wie fit du bist, misst du am besten an dir selbst: Wiederhole den Test alle 4–6 Wochen unter gleichen Bedingungen. Die Watt-Werte des WP1000 sind aus der Kalibrierung geschätzt und nicht direkt mit Concept2 oder anderen Geräten vergleichbar – Veränderungen von Test zu Test sind aber aussagekräftig.</p>`;
    const h = tests(); h.unshift({ date: new Date().toISOString(), ...tr }); store.set('tests', h.slice(0, 40));
  }
  const cards = [
    ['Zeit', fmtTime(secs)], ['Strecke', fmtDist(dist)], ['Ø Leistung', Math.round(avgP) + ' W'],
    ['Ø /500 m', secs > 0 && dist > 0 ? fmtTime((500 * secs) / dist) : '–'], ['Ø Zugrate', avgSpm.toFixed(1)],
    ['Züge', strokes.length], ['kcal', Math.round(g.kcal)], ['Punkte', g.score], ['Im Ziel', Math.round(inZone) + ' %'],
    ['Ø Technik', avgQ != null ? Math.round(avgQ) + ' / 100' : '–'],
  ];
  $('result-grid').innerHTML = cards.map(([l, v]) => `<div class="m"><label>${l}</label><div>${v}</div></div>`).join('');
  // Abschnitte
  const rows = g.plan.segs.map((s, i) => {
    const st = g.segStats[i];
    if (!st.strokes) return '';
    return `<tr><td>${s.label}</td><td>${s.watt} W · ${s.spm}</td><td>${Math.round(st.pSum / st.strokes)} W · ${(st.spmSum / st.strokes).toFixed(1)}</td><td>${Math.round((100 * st.inZone) / st.strokes)} %</td></tr>`;
  }).join('');
  $('result-table').innerHTML = `<tr><th>Abschnitt</th><th>Ziel</th><th>Ist (Ø)</th><th>im Ziel</th></tr>${rows}`;
  // bester Zug
  const rf = { cv: $('result-force'), ctx: $('result-force').getContext('2d') };
  const r = rf.cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  rf.w = r.width; rf.h = r.height; rf.cv.width = r.width * dpr; rf.cv.height = r.height * dpr; rf.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawCurveInto(rf, g.bestCurve ? [g.bestCurve.raw] : [], { ideal: true, zones: true, prev: false });
  // häufigstes Technik-Thema
  const cnt = {};
  forces.analyses.forEach((x) => x && x.issues.forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)));
  const top = Object.entries(cnt).sort((p, q) => q[1] - p[1])[0];
  $('result-tip').innerHTML = g.bestCurve ? `Bester Zug: ${g.bestCurve.score} / 100. ` + (top ? `Häufigstes Thema: ${ISSUES[top[0]].text}` : 'Keine wiederkehrenden Technikfehler – stark!') : 'Keine Kraftkurven empfangen.';

  // Referenzleistung vorschlagen (aus den Dauer-Abschnitten)
  let sum = 0, n = 0;
  g.plan.segs.forEach((s, i) => { const st = g.segStats[i]; if (['base', 'work'].includes(s.kind) && st.strokes >= 10) { sum += st.pSum / st.strokes / s.pf; n++; } });
  const btn = $('ref-update');
  btn.classList.add('hidden');
  if (tr) {
    btn.textContent = `Trainingspläne auf dieses Ergebnis einstellen: Dauerleistung ${tr.ref} W (bisher ${settings.ref} W)`;
    btn.onclick = () => { settings.ref = tr.ref; settings.refSet = true; saveSettings(); $('ref-power').value = tr.ref; btn.textContent = 'Gespeichert ✓ – alle Pläne nutzen jetzt deine Testwerte'; btn.disabled = true; };
    btn.disabled = false; btn.classList.remove('hidden');
  } else if (n && !g.test) {
    const sug = Math.round(sum / n / 5) * 5;
    if (Math.abs(sug - settings.ref) / settings.ref > 0.08 && inZone < 90) {
      btn.textContent = `Dauerleistung auf ${sug} W anpassen (bisher ${settings.ref} W)`;
      btn.onclick = () => { settings.ref = sug; settings.refSet = true; saveSettings(); $('ref-power').value = sug; btn.textContent = 'Gespeichert ✓'; btn.disabled = true; };
      btn.disabled = false; btn.classList.remove('hidden');
    }
  }
  // speichern
  if (secs > 30) {
    const h = history();
    h.unshift({
      date: new Date().toISOString(), key: g.key, label: planLabel(g.mode, g.amount, g.intensity), complete: !aborted,
      secs: Math.round(secs), dist: Math.round(dist), avgP: Math.round(avgP), score: g.score, quality: avgQ != null ? Math.round(avgQ) : null,
      inZone: Math.round(inZone), strokes: strokes.length, kcal: Math.round(g.kcal), track: g.track,
      // jede Zeile: [Zeit s, Watt, Zugrate, Technik, Zug s, Erholung s, Abschnitt, Kraftkurve N (24 Punkte), Befunde]
      strokeData: strokes.map((x) => [Math.round(x.t * 10) / 10, Math.round(x.p), Math.round(x.spm * 10) / 10, x.q, Math.round((x.dr || 0) * 100) / 100, Math.round((x.rc || 0) * 100) / 100, x.seg, x.c, x.is]),
    });
    // Zugdaten (~60 KB je Training) nur für die letzten 10 Trainings behalten – der Browser-Speicher ist auf ~5 MB begrenzt
    h.forEach((x, i) => { if (i >= 10) delete x.strokeData; });
    store.set('history', h.slice(0, 60));
  }
  renderHistory();
}

// ------------------------------------------------------------------ Einstellungen / Startseite
const settings = Object.assign({ mode: 'time', amount: 30, intensity: 'mod', ref: 35, voice: true, best: true, voiceURI: null, rate: 1.0, coachStyle: 'nett', metro: 'undzug' }, store.get('settings', {}));
voice.uri = settings.voiceURI; voice.rate = settings.rate;
// Der alte Startwert 60 W war für den WP1000 viel zu hoch (Kalibrier-Fahrt: 700 m in 5:21 ≈ 29 W).
// Nur korrigieren, wenn der Wert nie bewusst gesetzt wurde.
if (settings.ref === 60 && !settings.refSet) settings.ref = 35;

let piperVoices = [], piperLoaded = false;
async function loadPiperVoices() {
  try { piperVoices = await (await fetch('/tts/voices', { cache: 'no-store' })).json(); } catch { piperVoices = []; }
  piperLoaded = true;
  fillVoices();
}
function fillVoices() {
  const sel = $('voice-sel');
  const browser = 'speechSynthesis' in window ? speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith('de')) : [];
  const opt = (value, label) => `<option value="${value}">${label}</option>`;
  let html = '';
  const grp = (g, label) => { const vs = piperVoices.filter((v) => (v.group || 'lokal') === g); if (vs.length) html += `<optgroup label="${label}">${vs.map((v) => opt('piper:' + v.id, v.name)).join('')}</optgroup>`; };
  grp('online', 'Natürliche Stimmen (online, empfohlen)');
  grp('lokal', 'Offline-Stimmen (Piper)');
  if (browser.length) html += `<optgroup label="Browser-Stimmen">${browser.map((v) => opt(v.voiceURI, v.name.replace(/\s*\(.*\)$/, ''))).join('')}</optgroup>`;
  sel.innerHTML = html || opt('', 'Standardstimme');
  const values = [...sel.options].map((o) => o.value);
  // erst entscheiden, wenn die Server-Stimmen geladen sind – sonst würde die gespeicherte Wahl überschrieben
  if (!piperLoaded) { if (values.includes(settings.voiceURI)) sel.value = settings.voiceURI; return; }
  const pref = preferredVoice(values);
  // gespeicherte Wahl behalten; beim ersten Mal mit den neuen Online-Stimmen auf diese umstellen
  // einmalig (auch nach dem Anna-Fehler der letzten Version) auf die natürlichen Stimmen umstellen
  const upgrade = values.includes('piper:edge:florian') && settings.voiceGen !== 3;
  if (upgrade) settings.voiceGen = 3;
  if (upgrade || !settings.voiceChosen || !values.includes(settings.voiceURI)) settings.voiceURI = values.includes(pref) ? pref : values[0];
  sel.value = settings.voiceURI; voice.uri = settings.voiceURI;
  saveSettings();
}
/** Passende Standardstimme zum Coach-Stil: natürliche Online-Stimme, sonst Piper. */
function preferredVoice(values) {
  const drill = settings.coachStyle === 'drill';
  const order = drill ? ['piper:edge:drill', 'piper:de_DE-thorsten_emotional-medium#angry'] : ['piper:edge:florian', 'piper:de_DE-thorsten-high'];
  return order.find((v) => values.includes(v)) || values[0];
}
['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => voice.unlock(), { capture: true }));
function saveSettings() { store.set('settings', settings); }
const AMOUNTS = { time: [15, 20, 30, 45, 60], dist: [1000, 2000, 5000, 10000] };
const planLabel = (mode, amount, int) => mode === 'test' ? 'Leistungstest' : `${mode === 'time' ? amount + ' min' : fmtDist(amount)} · ${INTENSITY[int].name}`;

function renderSetup() {
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === settings.mode));
  document.querySelectorAll('[data-int]').forEach((b) => b.classList.toggle('on', b.dataset.int === settings.intensity));
  const isTest = settings.mode === 'test';
  ['amount-chips', 'amount-custom', 'amount-unit', 'intens-row'].forEach((id) => $(id).classList.toggle('hidden', isTest));
  const chips = $('amount-chips'); chips.innerHTML = '';
  for (const a of isTest ? [] : AMOUNTS[settings.mode]) {
    const b = document.createElement('button');
    b.className = 'chip' + (a === settings.amount ? ' on' : '');
    b.textContent = settings.mode === 'time' ? a + ' min' : fmtDist(a);
    b.onclick = () => { settings.amount = a; $('amount-custom').value = ''; saveSettings(); renderSetup(); };
    chips.appendChild(b);
  }
  $('amount-unit').textContent = settings.mode === 'time' ? 'Minuten' : 'Meter';
  if (!isTest && !AMOUNTS[settings.mode].includes(settings.amount)) $('amount-custom').value = settings.amount;
  $('ref-power').value = settings.ref;
  $('opt-voice').checked = settings.voice; $('opt-best').checked = settings.best;

  const plan = makePlan(settings.mode, settings.amount, settings.intensity, settings.ref);
  buildTimeline($('plan-preview'), plan);
  if (isTest) {
    const { start, inc } = plan.test;
    const trend = testTrend();
    $('plan-text').innerHTML = `<b>Stufentest</b> – findet heraus, wie viel Leistung du maximal schaffst, und stellt danach alle Trainingspläne darauf ein.<br>
      5 min Warm-up, dann beginnt Stufe 1 mit <b>${start} W</b>. Jede Minute kommen <b>${inc} W</b> dazu (Zugrate steigt mit). Rudere so lange, bis du die Stufe nicht mehr halten kannst –
      der Test endet automatisch, wenn du 15 s klar unter dem Ziel liegst oder aufhörst. Typisch sind 8–12 Minuten Test.<br>
      <span class="muted" style="font-size:14px">Ausgeruht und nicht direkt nach dem Essen machen. Nur wenn du gesund bist – bei Schwindel, Brustschmerz oder Atemnot sofort aufhören. Die Stufen richten sich nach deiner eingestellten Dauerleistung (${settings.ref} W).</span>`
      + (trend ? `<h3 style="margin:14px 0 6px">Dein Fitness-Verlauf</h3>${trend}` : '');
    return;
  }
  const main = plan.segs.find((s) => s.kind === 'base' || s.kind === 'work');
  const sprint = plan.segs.find((s) => s.kind === 'sprint');
  const dauer = plan.total - plan.warm - plan.cool;
  $('plan-text').innerHTML =
    `<b>${planLabel(settings.mode, settings.amount, settings.intensity)}</b> – etwa ${fmtTime(plan.total)} min, Coach-Boot fährt ${fmtDist(plan.coachTotal)}.<br>` +
    `${fmtTime(plan.warm)} Warm-up, ${fmtTime(dauer)} Hauptteil` + (plan.nSprint ? ` mit ${plan.nSprint} × ${sprint.label.startsWith('Steigerung') ? 'Steigerung' : 'Sprint'} (${Math.round(sprint.dur)} s, ${sprint.watt} W, ${sprint.spm}/min)` : '') +
    `, ${fmtTime(plan.cool)} Cooldown.` + (main ? ` Hauptziel: ${main.watt} W bei ${main.spm} Zügen/min (${fmtPace(main.watt)} /500 m).` : '');
  const best = bestRun(`${settings.mode}|${settings.amount}|${settings.intensity}`);
  if (best && settings.best) $('plan-text').innerHTML += `<br>Bestleistung für dieses Training: ${fmtTime(best.secs)} · ${fmtDist(best.dist)} – das lila Boot fährt sie nach.`;
}

function renderHistory() {
  const h = history();
  $('history-card').classList.toggle('hidden', !h.length);
  $('history').innerHTML = h.length ? `<table><tr><th>Datum</th><th>Training</th><th>Zeit</th><th>Strecke</th><th>Ø W</th><th>Technik</th><th>Punkte</th></tr>` +
    h.slice(0, 10).map((r) => `<tr><td>${new Date(r.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${new Date(r.date).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</td><td>${r.label}${r.complete ? '' : ' (abgebrochen)'}</td><td>${fmtTime(r.secs)}</td><td>${fmtDist(r.dist)}</td><td>${r.avgP}</td><td>${r.quality ?? '–'}</td><td>${r.score}</td></tr>`).join('') + '</table>' : '';
}

function init() {
  scene.cv = $('scene'); scene.ctx = scene.cv.getContext('2d');
  pacer.cv = $('pacer'); pacer.ctx = pacer.cv.getContext('2d');
  force.cv = $('force'); force.ctx = force.cv.getContext('2d');
  document.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => {
    settings.mode = b.dataset.mode; settings.amount = settings.mode === 'time' ? 30 : settings.mode === 'dist' ? 2000 : 0; $('amount-custom').value = ''; saveSettings(); renderSetup();
  }));
  document.querySelectorAll('[data-int]').forEach((b) => (b.onclick = () => { settings.intensity = b.dataset.int; saveSettings(); renderSetup(); }));
  $('amount-custom').onchange = (e) => {
    const v = Math.round(+e.target.value);
    if (v > 0) { settings.amount = settings.mode === 'time' ? clamp(v, 3, 240) : clamp(v, 200, 100000); saveSettings(); renderSetup(); }
  };
  $('ref-power').onchange = (e) => { const v = +e.target.value; if (v >= 10 && v <= 400) { settings.ref = Math.round(v); settings.refSet = true; saveSettings(); renderSetup(); } };
  $('opt-voice').onchange = (e) => { settings.voice = e.target.checked; saveSettings(); };
  fillVoices();
  if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', fillVoices);
  loadPiperVoices();
  $('coach-style').value = settings.coachStyle;
  $('metro-sel').innerHTML = Object.entries(METRO_MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('metro-sel').value = settings.metro;
  $('metro-sel').onchange = async (e) => {
    settings.metro = e.target.value; saveSettings();
    // kurze Hörprobe: 4 Takte bei 24 Zügen/min
    await metro.init(settings.metro);
    if (metro.ctx && settings.metro !== 'off') {
      const t0 = metro.ctx.currentTime + 0.2, per = 2.5;
      for (let i = 0; i < 3; i++) { metro.play('zug', t0 + i * per); if (settings.metro !== 'zug') metro.play('und', t0 + i * per + per * 0.62); }
    }
  };
  $('coach-style').onchange = (e) => {
    settings.coachStyle = e.target.value;
    const want = preferredVoice([...$('voice-sel').options].map((o) => o.value));
    if (want) { settings.voiceURI = want; voice.uri = want; $('voice-sel').value = want; }
    saveSettings(); voiceTest();
  };
  $('voice-sel').onchange = (e) => { settings.voiceURI = e.target.value; settings.voiceChosen = true; voice.uri = e.target.value; saveSettings(); voiceTest(); };
  $('voice-rate').value = String(settings.rate);
  $('voice-rate').onchange = (e) => { settings.rate = +e.target.value; voice.rate = settings.rate; saveSettings(); voiceTest(); };
  const voiceTest = () => { const was = voice.on; voice.on = true; voice.say(P().test()); voice.on = was; };
  voice.onState = (st, detail) => {
    const b = $('voice-test'), info = $('voice-status');
    b.textContent = st === 'loading' ? '⏳ lädt …' : '▶ Probe';
    if (info) info.textContent = st === 'error' ? `Fehler: ${detail}` : st === 'playing' ? '🔊 spielt' : '';
  };
  $('voice-test').onclick = voiceTest;
  $('opt-best').onchange = (e) => { settings.best = e.target.checked; saveSettings(); renderSetup(); };
  $('connect-btn').onclick = bleConnect;
  $('sim-btn').onclick = () => sim.start();
  $('sim-up').onclick = () => { sim.level = Math.min(1.6, sim.level + 0.1); sim.showLevel(); };
  $('sim-down').onclick = () => { sim.level = Math.max(0.4, sim.level - 0.1); sim.showLevel(); };
  $('start-btn').onclick = () => game.start();
  $('end-btn').onclick = () => { if (confirm('Training jetzt beenden?')) game.finish(true); };
  $('again-btn').onclick = () => { $('result').classList.add('hidden'); $('setup').classList.remove('hidden'); renderSetup(); };
  const toggle = (id, key) => ($(id).onclick = () => { force[key] = !force[key]; $(id).classList.toggle('on', force[key]); drawForce(); });
  toggle('t-ideal', 'showIdeal'); toggle('t-zones', 'showZones'); toggle('t-prev', 'showPrev');
  const hover = (e) => {
    const r = force.cv.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    force.hoverX = (x - 46) / (r.width - 46 - 12); drawForce();
  };
  force.cv.addEventListener('mousemove', hover); force.cv.addEventListener('touchmove', hover, { passive: true });
  force.cv.addEventListener('mouseleave', () => { force.hoverX = null; drawForce(); });
  window.addEventListener('resize', () => game.active && resizeCanvases());
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && game.active) {
      const order = Object.keys(METRO_MODES), next = order[(order.indexOf(metro.mode) + 1) % order.length];
      settings.metro = next; saveSettings(); $('metro-sel').value = next;
      metro.init(next).then(() => metro.start());
      game.banner('Metronom: ' + METRO_MODES[next]);
      return;
    }
    if (dev.source !== 'sim') return;
    if ((e.key === 't' || e.key === 'T') && game.active) {
      pacer.show = !pacer.show; $('pacer-wrap').classList.toggle('hidden', !pacer.show); resizeCanvases();
    }
    if (e.key === 'ArrowUp') $('sim-up').click();
    if (e.key === 'ArrowDown') $('sim-down').click();
  });
  renderSetup(); renderHistory();
  requestAnimationFrame(loop);
}

if (typeof document !== 'undefined') init();
if (typeof module !== 'undefined') module.exports = { buildPlan, makePlan, analyzeCurve, simCurve, coachDistAt, coachTimeAtDist, speedFromPower, INTENSITY };
