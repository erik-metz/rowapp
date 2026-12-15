/** German. The coach texts are byte-identical to prototype/app.js (checked by tests/coach.test.ts). */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: 'Warm-up', base: 'Dauerzug', build: 'Steigerung', sprint: 'Sprint', work: 'Belastung', rest: 'Erholung', cool: 'Cooldown', step: 'Stufe',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'Druck früher ansetzen', text: '<b>Zögerlicher Start:</b> Die Kraft kommt erst spät. Nicht stärker ziehen – dieselbe Kraft nur früher ansetzen: Griff fassen, Beine sofort anschieben, nicht erst anrollen.',
    say: ['Nicht stärker, nur früher. Beine gleich an der Auslage anschieben.', 'Gleiche Kraft, aber direkt am Anfang des Zugs einsetzen.'] },
  latePeak: { short: 'früher mit den Beinen', text: '<b>Kraftspitze kommt spät:</b> Früher und explosiver mit den Beinen drücken, nicht erst mit dem Rücken ziehen.',
    say: ['Früher mit den Beinen drücken. Der Zug beginnt mit den Beinen, nicht mit dem Rücken.', 'Mehr Beine am Anfang. Arme noch lang lassen.'] },
  earlyDrop: { short: 'Druck nach den Beinen halten', text: '<b>Kraft bricht nach den Beinen ein:</b> Oberkörper früher öffnen und den Druck halten, bis die Arme übernehmen.',
    say: ['Nach den Beinen den Oberkörper aufmachen und den Druck halten.', 'Nicht nachlassen, wenn die Beine gestreckt sind. Oberkörper zurücklehnen und weiterziehen.'] },
  dip: { short: 'flüssiger Übergang Beine → Rücken', text: '<b>Delle in der Mitte:</b> Der Übergang Beine → Oberkörper ist nicht flüssig. Oberkörper öffnen, solange die Beine noch drücken.',
    say: ['Flüssiger Übergang. Oberkörper schon öffnen, während die Beine noch drücken.', 'Keine Pause zwischen Beinen und Oberkörper. Alles in einer Bewegung.'] },
  abruptEnd: { short: 'Arme durchziehen', text: '<b>Kraft endet abrupt:</b> Arme aktiv bis zum Körper durchziehen, statt den Zug abzubrechen.',
    say: ['Zum Schluss die Arme bis zum Bauch durchziehen.', 'Zug ganz zu Ende ziehen. Hände bis an den Körper.'] },
  jagged: { short: 'gleichmäßiger Druck', text: '<b>Unruhige Kurve:</b> Gleichmäßig und kontrolliert Druck aufbauen, nicht ruckartig ziehen.',
    say: ['Gleichmäßig ziehen, nicht reißen.'] },
  rushed: { short: 'ruhiger nach vorne rollen', text: '<b>Zu schnell nach vorne:</b> Die Erholung sollte etwa doppelt so lang sein wie der Zug. Hände zuerst raus, dann Oberkörper vor, dann die Beine beugen.',
    say: ['Ruhiger nach vorne rollen. Erst die Hände raus, dann den Oberkörper, dann die Beine.', 'Mehr Zeit in der Erholung. Hände zuerst wegbringen, dann langsam vorrollen.'] },
  armsEarly: { short: 'Arme lang lassen', text: '<b>Arme ziehen zu früh:</b> Zu Beginn kommt kaum Kraft an. Arme lang lassen, bis die Beine fast gestreckt sind.',
    say: ['Arme lang lassen, bis die Beine gestreckt sind. Erst dann mit den Armen ziehen.'] },
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Nicht fester, früher! Beine sofort an der Auslage!', 'Gleiche Kraft, aber sofort! Nicht erst anrollen!'],
  latePeak: ['Früher mit den Beinen! Der Zug fängt mit den Beinen an, nicht mit dem Rücken!', 'Beine zuerst! Wie oft soll ich das noch sagen?'],
  earlyDrop: ['Nicht schlappmachen nach den Beinen! Oberkörper auf und weiterziehen!', 'Druck halten! Bis zum Ende, nicht bis zur Hälfte!'],
  dip: ['Ein Zug, eine Bewegung! Keine Pause zwischen Beinen und Oberkörper!', 'Flüssig! Oberkörper auf, solange die Beine noch drücken!'],
  abruptEnd: ['Zieh durch bis zum Bauch! Halbe Sachen gibt es hier nicht!', 'Arme durchziehen! Ganz! Bis an den Körper!'],
  jagged: ['Gleichmäßig ziehen! Nicht reißen wie ein Anfänger!'],
  rushed: ['Nicht nach vorne hetzen! Hände raus, Oberkörper, dann Beine! In der Reihenfolge!', 'Ruhig nach vorne! Die Kraft kommt im Zug, nicht beim Zurückrollen!'],
  armsEarly: ['Arme lang lassen! Erst Beine, dann Arme! Grundausbildung!'],
};

const friendly: Phrases = {
  ready: () => 'Training bereit. Der erste Zug startet die Uhr.',
  go: (s: Segment) => `Los gehts. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Warm-up. Ganz locker, Zugrate ${s.spm}, etwa ${s.watt} Watt.` : s.kind === 'step' ? (s.n === 1 ? `Der Test beginnt. Stufe 1. ${s.watt} Watt. Jede Minute wird es etwas mehr.` : `Stufe ${s.n}. ${s.watt} Watt.`)
    : `${segName[s.kind]}. Zugrate ${s.spm}. Leistung ${s.watt} Watt.`,
  testLow: (s: Segment) => [`Halten! ${s.watt} Watt. Noch nicht aufgeben.`, `Dranbleiben! Kräftig mit den Beinen. ${s.watt} Watt.`],
  testEnd: (w: number) => `Test beendet. Deine Maximalleistung: ${w} Watt. Jetzt ein paar Minuten locker ausrudern.`,
  sprintSoon: (s: Segment) => `Sprint in 5 Sekunden. Zugrate ${s.spm}. Leistung ${s.watt} Watt.`,
  sprintDone: () => 'Sprint geschafft. Gut gemacht.',
  sprintMiss: () => 'Sprint vorbei. Beim nächsten Mal etwas mehr Druck.',
  finish: () => 'Geschafft! Super Training.',
  aborted: () => 'Training beendet.',
  pLow: (s: Segment) => [`Mehr Druck. Ziel ${s.watt} Watt.`, `Kräftiger mit den Beinen abdrücken. ${s.watt} Watt.`],
  sLow: (s: Segment) => [`Schlagzahl erhöhen auf ${s.spm}.`, `Etwas zügiger nach vorne. Zugrate ${s.spm}.`],
  sHigh: (s: Segment) => [`Ruhiger. Zugrate ${s.spm}. Länger gleiten lassen.`, `Weniger Schläge, dafür kräftiger. Zugrate ${s.spm}.`],
  pHigh: (s: Segment) => [`Etwas lockerer. ${s.watt} Watt reichen.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Sehr sauberer Zug. Weiter so.', 'Gute Kurve. Genau so.', 'Schöner Rhythmus. Bleib dran.'],
  test: () => 'Sprint in 5 Sekunden. Zugrate 27. Leistung 81 Watt. Früher mit den Beinen drücken.',
};

const drill: Phrases = {
  ready: () => 'Achtung! Auf die Rollsitze! Der erste Zug startet die Uhr. Wir beginnen locker.',
  go: (s: Segment) => s.kind === 'warm' ? 'Abmarsch! Locker einrudern, die Muskeln warm machen.' : `Los, los, los! ${segName[s.name]}! Abmarsch!`,
  seg: (s: Segment) => ({
    warm: `Warm-up. Zugrate ${s.spm}, etwa ${s.watt} Watt. Ganz locker, noch nicht powern.`,
    base: `Dauerzug! Zugrate ${s.spm}! ${s.watt} Watt! Keine Ausreden!`,
    work: `Belastung! Zugrate ${s.spm}! ${s.watt} Watt! Jetzt wird gearbeitet!`,
    sprint: `Sprint! Zugrate ${s.spm}! ${s.watt} Watt! Gib alles, was du hast!`,
    rest: `Erholung! Zugrate ${s.spm}. Durchatmen, aber nicht ausruhen!`,
    cool: `Cooldown. Zugrate ${s.spm}. Locker ausrudern. Das hast du dir verdient.`,
    step: s.n === 1 ? `Der Test beginnt! Stufe 1! ${s.watt} Watt! Jede Minute legen wir nach!` : `Stufe ${s.n}! ${s.watt} Watt! Weiter!`,
  })[s.kind],
  testLow: (s: Segment) => [`Halten! ${s.watt} Watt! Du gibst jetzt nicht auf!`, `Beißen! ${s.watt} Watt! Schmerz ist nur Schwäche, die den Körper verlässt!`],
  testEnd: (w: number) => `Test beendet! ${w} Watt Maximalleistung! Jetzt locker ausrudern, Rekrut!`,
  sprintSoon: (s: Segment) => `Sprint in 5 Sekunden! Mach dich bereit! ${s.watt} Watt, Zugrate ${s.spm}!`,
  sprintDone: () => 'Sprint geschafft! Nicht schlecht, Rekrut!',
  sprintMiss: () => 'Das war kein Sprint, das war ein Spaziergang! Beim nächsten will ich mehr sehen!',
  finish: () => 'Geschafft! Gute Arbeit, Rekrut! Wegtreten!',
  aborted: () => 'Aufgegeben? Das merk ich mir!',
  pLow: (s: Segment) => [`Mehr Druck! ${s.watt} Watt! Das ist hier kein Kaffeekränzchen!`, `Beine! Drück das Wasser weg! ${s.watt} Watt!`, `Ist das alles? ${s.watt} Watt will ich sehen!`],
  sLow: (s: Segment) => [`Schneller! Zugrate ${s.spm}! Hopp, hopp!`, `Tempo! Zugrate ${s.spm}! Nicht einschlafen!`],
  sHigh: (s: Segment) => [`Nicht hetzen! Zugrate ${s.spm}! Kraft statt Hektik!`, `Langsamer nach vorne! Zugrate ${s.spm}! Du bist nicht auf der Flucht!`],
  pHigh: (s: Segment) => [`Langsam, Tiger! ${s.watt} Watt reichen. Spar dir das für den Sprint!`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['Sauber! So will ich das sehen!', 'Jawohl! Genau so weiter!', 'Das ist ein Zug! Weiter so!'],
  test: () => 'Sprint in 5 Sekunden! Mach dich bereit! Mehr Druck! Das ist hier kein Kaffeekränzchen!',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Ganz ruhig, kein Stress. Zugrate etwa ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Langsam anfangen. Das ist noch das Warm-up.' : 'Locker ausrudern, nicht mehr drücken.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Gemütlich', text: 'Locker, ruhiger Rhythmus, ein paar kurze Steigerungen' },
  mod: { name: 'Moderat', text: 'Gleichmäßiger Dauerzug mit regelmäßigen 30-s-Sprints' },
  hard: { name: 'Auf Zug', text: 'Intervalle über der Dauerleistung und harte Sprints' },
};

const metroModes: Record<MetroMode, string> = { off: 'Aus', click: 'Klick', stroke: '„Zug!“', andStroke: '„Und – Zug!“' };

const de: Messages = {
  app: {
    subtitle: 'Training mit Coach-Boot, Sprints und Kraftkurven-Analyse für deinen WP1000',
    description: 'Rudertraining als Spiel – Coach-Boot, Sprints und Kraftkurven-Analyse für das smarte Wasserrudergerät',
    language: 'Sprache',
  },
  conn: {
    idle: 'nicht verbunden',
    searching: 'suche …',
    connecting: 'verbinde …',
    connected: (name: string) => `verbunden mit ${name}`,
    device: 'Rudergerät',
    failed: 'Verbindung fehlgeschlagen – nochmal versuchen',
    lost: 'Verbindung verloren – verbinde neu …',
    sim: 'Simulation aktiv',
    noBluetooth: 'Dieser Browser hat kein Web Bluetooth. Bitte Chrome verwenden (bei Brave: brave://flags/#brave-web-bluetooth-api aktivieren).',
  },
  setup: {
    machine: 'Rudergerät',
    connect: 'Mit Rudergerät verbinden',
    simulate: 'Ohne Gerät testen (Simulation)',
    tip: 'Tipp: Vorher einmal am Griff ziehen, damit der ESP32 wach ist. Die Web-App vom ESP Rowing Monitor in anderen Tabs vorher schließen.',
    workout: 'Training',
    byTime: 'Nach Zeit',
    byDistance: 'Nach Strecke',
    fitnessTest: 'Leistungstest',
    customValue: 'eigener Wert',
    minutes: 'Minuten',
    metres: 'Meter',
    plan: 'Dein Plan',
    legendWork: 'Sprint / Belastung',
    refLabel: 'Deine Dauerleistung (moderat):',
    refNote: 'Watt – daraus werden alle Zielwerte berechnet. Am genauesten bestimmt sie der Leistungstest.',
    best: 'Gegen meine Bestleistung fahren (falls vorhanden)',
    voice: 'Sprachansagen',
    metronome: 'Metronom:',
    metronomeTitle: 'Taktgeber in der Ziel-Zugrate (im Training mit Taste M umschalten)',
    coach: 'Coach:',
    voiceLabel: 'Stimme:',
    speed: 'Tempo:',
    rates: { calm: 'ruhig', normal: 'normal', brisk: 'zügig' },
    sample: '▶ Probe',
    loading: '⏳ lädt …',
    playing: '🔊 spielt',
    voiceError: (detail: string) => `Fehler: ${detail}`,
    audioBlocked: 'Ton blockiert – einmal auf die Seite klicken',
    start: 'Training starten',
    fitnessHistory: 'Dein Fitness-Verlauf',
    planSummary: (p) =>
      `<b>${p.label}</b> – etwa ${p.total} min, Coach-Boot fährt ${p.coachDist}.<br>` +
      `${p.warm} Warm-up, ${p.main} Hauptteil` +
      (p.sprints ? ` mit ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      `, ${p.cool} Cooldown.` +
      (p.target ? ` Hauptziel: ${p.target.watt} W bei ${p.target.spm} Zügen/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Bestleistung für dieses Training: ${p.best.time} · ${p.best.dist} – das lila Boot fährt sie nach.` : ''),
    testIntro: (p) =>
      `<b>Stufentest</b> – findet heraus, wie viel Leistung du maximal schaffst, und stellt danach alle Trainingspläne darauf ein.<br>` +
      `5 min Warm-up, dann beginnt Stufe 1 mit <b>${p.start} W</b>. Jede Minute kommen <b>${p.inc} W</b> dazu (Zugrate steigt mit). Rudere so lange, bis du die Stufe nicht mehr halten kannst – ` +
      `der Test endet automatisch, wenn du 15 s klar unter dem Ziel liegst oder aufhörst. Typisch sind 8–12 Minuten Test.<br>` +
      `<span class="muted" style="font-size:14px">Ausgeruht und nicht direkt nach dem Essen machen. Nur wenn du gesund bist – bei Schwindel, Brustschmerz oder Atemnot sofort aufhören. Die Stufen richten sich nach deiner eingestellten Dauerleistung (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Leistungstest', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Letzte Trainings', date: 'Datum', workout: 'Training', time: 'Zeit', distance: 'Strecke', avgW: 'Ø W', technique: 'Technik', points: 'Punkte',
    aborted: ' (abgebrochen)',
  },
  zones: {
    zone: 'Bereich', watts: 'Watt', purpose: 'Wofür',
    list: [
      { name: 'Regeneration', use: 'ganz locker, ausrudern' },
      { name: 'Grundlage', use: 'lange Einheiten, Unterhaltung möglich – Großteil des Trainings' },
      { name: 'Tempo', use: 'zügig, ganze Sätze werden schwer' },
      { name: 'Schwelle', use: 'hart, 2–4 × 8–10 min' },
      { name: 'VO₂max', use: 'sehr hart, 4–6 × 3 min' },
      { name: 'Anaerob', use: 'Sprints 20–40 s' },
    ],
    upTo: (w: number) => `bis ${w} W`,
    over: (w: number) => `über ${w} W`,
  },
  tests: { test: 'Test', map: 'Maximalleistung', ftp: 'Schwelle (geschätzt)', change: 'Veränderung' },
  training: {
    distLeft: (m: number) => `noch ${m} m`,
    timeLeft: (t: string) => `noch ${t}`,
    next: (label: string, w: number) => ` · danach: ${label} (${w} W)`,
    nextFinish: ' · danach: Ziel!',
    zone: { ok: 'im Ziel', warm: 'locker einrudern', cool: 'locker ausrudern', ready: 'bereit', pLow: 'mehr Druck', sLow: 'Schlagzahl rauf', sHigh: 'ruhiger, länger gleiten', pHigh: 'etwas lockerer' },
    target: 'Ziel',
    guide: 'Richtwert',
    approx: 'ca. ',
    points: 'Punkte',
    streak: (n: number) => ` · Serie ${n}`,
    paused: 'Pause',
    pausedHint: 'Weiterrudern setzt das Training fort',
    waitTitle: 'Leg los –',
    waitHint: 'der erste Zug startet das Training',
    simulation: 'Simulation:',
    easier: '− leichter',
    harder: '+ stärker',
    simLevel: (pct: number) => `${pct} % vom Ziel`,
    forceTitle: 'Kraftkurve letzter Zug',
    technique: ' / 100 Technik',
    lastStroke: 'Dein letzter Zug',
    targetCurve: 'Soll-Kurve',
    prevStrokes: 'Vorherige 3 Züge',
    pacerTitle: 'Taktgeber: die Figur rudert im Ziel-Takt vor (Taste T blendet ein/aus)',
    time: 'Zeit', remaining: 'Noch', distance: 'Strecke', power: 'Leistung', pace: '/500 m', rate: 'Zugrate', strokes: 'Züge', kcal: 'kcal',
    end: 'Training beenden',
    endConfirm: 'Training jetzt beenden?',
  },
  game: {
    sprintSoon: 'Sprint in 5 Sekunden!',
    hold: (w: number) => `Halten! ${w} W`,
    sprintDone: 'Sprint geschafft! +50',
    sprintMissed: 'Sprint vorbei – nächstes Mal mehr Druck!',
    segment: (label: string, w: number, spm: number) => `${label}: ${w} W · ${spm} Züge/min`,
    connectionLost: 'Verbindung zum Rudergerät verloren – verbinde neu …',
    metronome: (mode: string) => `Metronom: ${mode}`,
    tipInitial: 'Die Kurve erscheint nach jedem Zug.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Saubere Kurvenform</span> – Beine, Rücken und Arme arbeiten gut zusammen. Genau so weiter!',
    tipOff: 'Kein grober Fehler, aber die Form weicht noch vom Soll ab – vergleiche deine Kurve mit der gestrichelten Soll-Kurve.',
    focus: (n: number, short: string) => `Technik-Fokus (${n} der letzten 10 Züge): ${short}`,
  },
  result: {
    done: 'Geschafft!',
    ended: 'Training beendet',
    testTitle: (w: number) => `Leistungstest: ${w} W`,
    testAborted: 'Leistungstest abgebrochen (zu früh – erst ab Stufe 2 auswertbar)',
    yourResult: 'Dein Ergebnis',
    map: 'Maximalleistung (MAP)',
    ftp: 'Schwelle (geschätzt)',
    steps: 'Stufen geschafft',
    peak: 'Spitze (1 Zug)',
    maxRate: 'Max. Zugrate',
    sinceLast: 'Seit letztem Test',
    firstTest: 'erster Test',
    explain: '<b>Maximalleistung</b> = die höchste Stufe, die du gehalten hast (anteilig für die angefangene Minute). Die <b>Schwelle</b> (≈ 75 %) ist die Leistung, ' +
      'die du etwa eine Stunde lang durchhalten könntest. Daraus ergeben sich deine Trainingsbereiche:',
    note: 'Wie fit du bist, misst du am besten an dir selbst: Wiederhole den Test alle 4–6 Wochen unter gleichen Bedingungen. Die Watt-Werte des WP1000 sind aus der ' +
      'Kalibrierung geschätzt und nicht direkt mit Concept2 oder anderen Geräten vergleichbar – Veränderungen von Test zu Test sind aber aussagekräftig.',
    cards: { time: 'Zeit', distance: 'Strecke', avgPower: 'Ø Leistung', avgPace: 'Ø /500 m', avgRate: 'Ø Zugrate', strokes: 'Züge', kcal: 'kcal', points: 'Punkte', inZone: 'Im Ziel', avgTechnique: 'Ø Technik' },
    bestStroke: 'Dein bester Zug (Technik)',
    segments: 'Abschnitte',
    segment: 'Abschnitt', target: 'Ziel', actual: 'Ist (Ø)', inZone: 'im Ziel',
    back: 'Zurück zur Auswahl',
    tipBest: (score: number) => `Bester Zug: ${score} / 100. `,
    tipTop: (text: string) => `Häufigstes Thema: ${text}`,
    tipNone: 'Keine wiederkehrenden Technikfehler – stark!',
    tipNoCurves: 'Keine Kraftkurven empfangen.',
    refFromTest: (ref: number, cur: number) => `Trainingspläne auf dieses Ergebnis einstellen: Dauerleistung ${ref} W (bisher ${cur} W)`,
    refFromTestSaved: 'Gespeichert ✓ – alle Pläne nutzen jetzt deine Testwerte',
    refAdjust: (sug: number, cur: number) => `Dauerleistung auf ${sug} W anpassen (bisher ${cur} W)`,
    refSaved: 'Gespeichert ✓',
  },
  chart: {
    regions: { legs: 'Beine', back: 'Rücken', arms: 'Arme' },
    noStroke: 'Noch kein Zug – die Kurve erscheint nach jedem Zug',
    target: 'Soll',
    peak: (n: number, pct: number) => `Spitze ${n} N bei ${pct} %`,
    hoverTarget: (n: number) => ` · Soll ${n} N`,
  },
  pacer: {
    paused: 'Pause',
    ready: 'Bereit – der erste Zug startet',
    catch: 'ZUG!',
    forward: 'vor …',
    drive: 'Zug',
    recovery: 'ruhig vorrollen',
    rate: 'Takt',
    you: 'Du',
  },
  scene: { best: 'Bestleistung', coach: 'Coach', you: 'Du', zoomed: (m: number) => `Ansicht: ${m} m (herausgezoomt)` },
  metro: { modes: metroModes, stroke: 'Zug.', strokeDrill: 'Zug!', and: 'und' },
  voices: {
    online: 'Natürliche Stimmen (online, empfohlen)',
    local: 'Offline-Stimmen (Piper)',
    browser: 'Browser-Stimmen',
    fallback: 'Standardstimme',
    male: 'männlich',
    female: 'weiblich',
    traits: { natural: 'sehr natürlich', clear: 'klar', young: 'jung', deep: 'tief & laut', brisk: 'zackig', calm: 'ruhig' },
    drill: 'Drill-Instructor',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Trainerboot:',
    title: 'Wie hart das Trainerboot gegen dich fährt. Schrittmacher fährt genau nach Plan, wie bisher.',
    /** aggressiveness 0–3 */
    levels: ['Schrittmacher', 'Locker', 'Ehrgeizig', 'Hart (mit Attacken)'],
    overtaken: (n: number) => `Überholt! +${n} Punkte`,
    /** spoken lines per coach style */
    friendly: { overtake: ['Überholt! Super, jetzt halt mich hinter dir.', 'Du bist vorbei! Halte die Führung!'], attack: ['Ich ziehe jetzt an – geh mit, wenn du kannst!', 'Achtung, ich greife an. Bleib dran!'], passed: ['Ich bin vorbei. Hol mich zurück!', 'Ich liege vorn – kämpf dich ran!'] } satisfies OpponentLines,
    drill: { overtake: ['Überholt! Jetzt lass mich ja nicht wieder vorbei!', 'Du bist vorbei! Nicht nachlassen!'], attack: ['Ich komme dich holen!', 'Angriff! Halt dagegen!'], passed: ['Zu langsam! Ich bin vorbei!', 'Siehst du mein Heck? Hol es dir!'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Freundlicher Trainer', drill: 'Drill-Instructor' },
  heartRate: {
    title: 'Herzfrequenz',
    connect: 'Brustgurt verbinden',
    /** connection status when the strap has no name */
    device: 'Brustgurt',
    tip: 'Optional: jeder Bluetooth-Brustgurt mit dem Standard-Herzfrequenzsignal (z. B. Polar H10, Garmin HRM). Das Training funktioniert auch ohne.',
    maxHr: 'Maximale Herzfrequenz',
    birthYear: 'Geburtsjahr',
    maxEstimated: (n: number) => `Geschätztes Maximum: ${n} bpm (208 − 0,7 × Alter)`,
    maxSet: (n: number) => `Bereiche auf Basis von ${n} bpm`,
    noMax: 'Geburtsjahr oder maximale Herzfrequenz eintragen, um die Herzfrequenzbereiche zu sehen.',
    bpm: 'bpm',
    avg: 'Ø Herzfrequenz',
    max: 'Höchste Herzfrequenz',
    history: 'Puls Ø / max',
    /** short zone label in the workout display */
    zone: (n: number) => `B${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Sehr locker', 'Locker', 'Mittel', 'Hart', 'Maximal'],
    lost: 'Brustgurt getrennt – verbinde neu …',
  },
  coach,
};

export default de;
