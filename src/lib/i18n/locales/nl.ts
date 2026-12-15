/** Dutch. */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: 'Warming-up', base: 'Duurroeien', build: 'Versnelling', sprint: 'Sprint', work: 'Blok', rest: 'Herstel', cool: 'Cooling-down', step: 'Trede',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'eerder druk zetten', text: '<b>Aarzelende start:</b> De kracht komt pas laat. Niet harder trekken – dezelfde kracht alleen eerder zetten: handvat pakken, meteen met de benen duwen, niet eerst aanlopen.',
    say: ['Niet harder, alleen eerder. Duw meteen bij de inpik met de benen.', 'Zelfde kracht, maar direct aan het begin van de haal.'] },
  latePeak: { short: 'eerder met de benen', text: '<b>Krachtpiek komt laat:</b> Duw eerder en explosiever met de benen, in plaats van met de rug te beginnen.',
    say: ['Eerder met de benen duwen. De haal begint met de benen, niet met de rug.', 'Meer benen aan het begin. Armen nog lang.'] },
  earlyDrop: { short: 'druk vasthouden na de benen', text: '<b>Kracht zakt in na de benen:</b> Open het bovenlichaam eerder en houd de druk vast tot de armen het overnemen.',
    say: ['Na de benen het bovenlichaam openen en de druk vasthouden.', 'Niet loslaten als de benen gestrekt zijn. Achterover en doortrekken.'] },
  dip: { short: 'vloeiende overgang benen → rug', text: '<b>Deuk in het midden:</b> De overgang van benen naar bovenlichaam is niet vloeiend. Open het bovenlichaam terwijl de benen nog duwen.',
    say: ['Vloeiende overgang. Bovenlichaam al openen terwijl de benen nog duwen.', 'Geen pauze tussen benen en bovenlichaam. Alles in één beweging.'] },
  abruptEnd: { short: 'armen doortrekken', text: '<b>Kracht stopt abrupt:</b> Trek de armen actief door tot aan het lichaam, in plaats van de haal af te breken.',
    say: ['Trek aan het eind de armen door tot je buik.', 'Maak de haal helemaal af. Handen tot aan het lichaam.'] },
  jagged: { short: 'gelijkmatige druk', text: '<b>Onrustige curve:</b> Bouw de druk gelijkmatig en gecontroleerd op, niet met rukken.',
    say: ['Gelijkmatig trekken, niet rukken.'] },
  rushed: { short: 'rustiger oprijden', text: '<b>Te snel naar voren:</b> Het oprijden hoort ongeveer twee keer zo lang te duren als de haal. Eerst de handen weg, dan het bovenlichaam naar voren, dan de benen buigen.',
    say: ['Rustiger oprijden. Eerst de handen, dan het bovenlichaam, dan de benen.', 'Neem meer tijd voor het oprijden. Eerst de handen weg, dan langzaam naar voren.'] },
  armsEarly: { short: 'armen lang houden', text: '<b>Armen trekken te vroeg:</b> Aan het begin komt nauwelijks kracht aan. Houd de armen lang tot de benen bijna gestrekt zijn.',
    say: ['Armen lang tot de benen gestrekt zijn. Pas dan met de armen trekken.'] },
};

const friendly: Phrases = {
  ready: () => 'Training klaar. De eerste haal start de klok.',
  go: (s: Segment) => `Daar gaan we. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Warming-up. Heel rustig, tempo ${s.spm}, ongeveer ${s.watt} watt.` : s.kind === 'step' ? (s.n === 1 ? `De test begint. Trede 1. ${s.watt} watt. Elke minuut wordt het iets zwaarder.` : `Trede ${s.n}. ${s.watt} watt.`)
    : `${segName[s.kind]}. Tempo ${s.spm}. Vermogen ${s.watt} watt.`,
  testLow: (s: Segment) => [`Volhouden! ${s.watt} watt. Nog niet opgeven.`, `Blijf erbij! Duw krachtig met de benen. ${s.watt} watt.`],
  testEnd: (w: number) => `Test klaar. Je maximale vermogen: ${w} watt. Roei nu een paar minuten rustig uit.`,
  sprintSoon: (s: Segment) => `Sprint over 5 seconden. Tempo ${s.spm}. Vermogen ${s.watt} watt.`,
  sprintDone: () => 'Sprint gehaald. Goed gedaan.',
  sprintMiss: () => 'Sprint voorbij. Volgende keer iets meer druk.',
  finish: () => 'Gelukt! Super training.',
  aborted: () => 'Training gestopt.',
  pLow: (s: Segment) => [`Meer druk. Doel ${s.watt} watt.`, `Krachtiger met de benen afzetten. ${s.watt} watt.`],
  sLow: (s: Segment) => [`Tempo omhoog naar ${s.spm}.`, `Iets vlotter oprijden. Tempo ${s.spm}.`],
  sHigh: (s: Segment) => [`Rustiger. Tempo ${s.spm}. Laat de boot lopen.`, `Minder halen, maar krachtiger. Tempo ${s.spm}.`],
  pHigh: (s: Segment) => [`Iets rustiger. ${s.watt} watt is genoeg.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Heel zuivere haal. Ga zo door.', 'Mooie curve. Precies zo.', 'Mooi ritme. Hou het vast.'],
  test: () => 'Sprint over 5 seconden. Tempo 27. Vermogen 81 watt. Eerder met de benen duwen.',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Niet harder, eerder! Benen meteen bij de inpik!', 'Zelfde kracht, maar nu! Niet eerst aanlopen!'],
  latePeak: ['Eerder met de benen! De haal begint met de benen, niet met de rug!', 'Benen eerst! Hoe vaak moet ik het nog zeggen?'],
  earlyDrop: ['Niet verslappen na de benen! Bovenlichaam open en doortrekken!', 'Druk vasthouden! Tot het eind, niet tot de helft!'],
  dip: ['Eén haal, één beweging! Geen pauze tussen benen en bovenlichaam!', 'Vloeiend! Bovenlichaam open terwijl de benen nog duwen!'],
  abruptEnd: ['Trek door tot je buik! Halve dingen doen we hier niet!', 'Armen doortrekken! Helemaal! Tot aan het lichaam!'],
  jagged: ['Gelijkmatig trekken! Niet rukken als een beginner!'],
  rushed: ['Niet naar voren jagen! Handen, bovenlichaam, dan benen! In die volgorde!', 'Rustig naar voren! De kracht zit in de haal, niet in het oprijden!'],
  armsEarly: ['Armen lang! Eerst benen, dan armen! Basisopleiding!'],
};

const drill: Phrases = {
  ready: () => 'Geef acht! Op de bankjes! De eerste haal start de klok. We beginnen rustig.',
  go: (s: Segment) => s.kind === 'warm' ? 'Voorwaarts, mars! Rustig inroeien, de spieren opwarmen.' : `Gaan, gaan, gaan! ${segName[s.name]}! Voorwaarts, mars!`,
  seg: (s: Segment) => ({
    warm: `Warming-up. Tempo ${s.spm}, ongeveer ${s.watt} watt. Heel rustig, nog niet knallen.`,
    base: `Duurroeien! Tempo ${s.spm}! ${s.watt} watt! Geen smoesjes!`,
    work: `Blok! Tempo ${s.spm}! ${s.watt} watt! Nu wordt er gewerkt!`,
    sprint: `Sprint! Tempo ${s.spm}! ${s.watt} watt! Geef alles wat je hebt!`,
    rest: `Herstel! Tempo ${s.spm}. Uitademen, maar niet gaan liggen!`,
    cool: `Cooling-down. Tempo ${s.spm}. Rustig uitroeien. Dat heb je verdiend.`,
    step: s.n === 1 ? `De test begint! Trede 1! ${s.watt} watt! Elke minuut gaat er wat bij!` : `Trede ${s.n}! ${s.watt} watt! Door!`,
  })[s.kind],
  testLow: (s: Segment) => [`Volhouden! ${s.watt} watt! Jij geeft nu niet op!`, `Bijten! ${s.watt} watt! Pijn is zwakte die het lichaam verlaat!`],
  testEnd: (w: number) => `Test voorbij! ${w} watt maximaal vermogen! Nu rustig uitroeien, rekruut!`,
  sprintSoon: (s: Segment) => `Sprint over 5 seconden! Maak je klaar! ${s.watt} watt, tempo ${s.spm}!`,
  sprintDone: () => 'Sprint gehaald! Niet slecht, rekruut!',
  sprintMiss: () => 'Dat was geen sprint, dat was een wandeling! Bij de volgende wil ik meer zien!',
  finish: () => 'Gelukt! Goed werk, rekruut! Ingerukt!',
  aborted: () => 'Opgegeven? Dat onthoud ik!',
  pLow: (s: Segment) => [`Meer druk! ${s.watt} watt! Dit is geen theekransje!`, `Benen! Duw dat water weg! ${s.watt} watt!`, `Is dat alles? Ik wil ${s.watt} watt zien!`],
  sLow: (s: Segment) => [`Sneller! Tempo ${s.spm}! Hup, hup!`, `Tempo! ${s.spm}! Niet in slaap vallen!`],
  sHigh: (s: Segment) => [`Niet jagen! Tempo ${s.spm}! Kracht, geen paniek!`, `Langzamer oprijden! Tempo ${s.spm}! Je bent niet op de vlucht!`],
  pHigh: (s: Segment) => [`Rustig aan, tijger! ${s.watt} watt is genoeg. Bewaar het voor de sprint!`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['Strak! Zo wil ik het zien!', 'Jawel! Precies zo doorgaan!', 'Dát is een haal! Ga zo door!'],
  test: () => 'Sprint over 5 seconden! Maak je klaar! Meer druk! Dit is geen theekransje!',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Heel rustig, geen stress. Tempo ongeveer ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Rustig beginnen. Dit is nog de warming-up.' : 'Rustig uitroeien, niet meer drukken.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Rustig', text: 'Ontspannen, rustig ritme, een paar korte versnellingen' },
  mod: { name: 'Gemiddeld', text: 'Gelijkmatig duurroeien met regelmatige sprints van 30 s' },
  hard: { name: 'Zwaar', text: 'Blokken boven je duurvermogen en harde sprints' },
};

const metroModes: Record<MetroMode, string> = { off: 'Uit', click: 'Klik', stroke: '‘Haal!’', andStroke: '‘En – haal!’' };

const nl: Messages = {
  app: {
    subtitle: 'Training met coachboot, sprints en krachtcurve-analyse voor je WP1000',
    description: 'Roeitraining als spel – coachboot, sprints en krachtcurve-analyse voor de slimme waterroeier',
    language: 'Taal',
  },
  conn: {
    idle: 'niet verbonden',
    searching: 'zoeken…',
    connecting: 'verbinden…',
    connected: (name: string) => `verbonden met ${name}`,
    device: 'roeitrainer',
    failed: 'verbinding mislukt – probeer het opnieuw',
    lost: 'verbinding verbroken – opnieuw verbinden…',
    sim: 'simulatie actief',
    noBluetooth: 'Deze browser heeft geen Web Bluetooth. Gebruik Chrome (in Brave: brave://flags/#brave-web-bluetooth-api inschakelen).',
  },
  setup: {
    machine: 'Roeitrainer',
    connect: 'Roeitrainer verbinden',
    simulate: 'Zonder apparaat proberen (simulatie)',
    tip: 'Tip: trek vooraf één keer aan het handvat, zodat de ESP32 wakker is. Sluit de web-app van ESP Rowing Monitor in andere tabbladen.',
    workout: 'Training',
    byTime: 'Op tijd',
    byDistance: 'Op afstand',
    fitnessTest: 'Conditietest',
    customValue: 'eigen waarde',
    minutes: 'minuten',
    metres: 'meter',
    plan: 'Je plan',
    legendWork: 'Sprint / blok',
    refLabel: 'Je duurvermogen (gemiddeld):',
    refNote: 'watt – hieruit worden alle doelen berekend. De conditietest bepaalt het het nauwkeurigst.',
    best: 'Tegen mijn persoonlijk record roeien (als dat er is)',
    voice: 'Gesproken aanwijzingen',
    metronome: 'Metronoom:',
    metronomeTitle: 'Tikt het doeltempo (tijdens de training wisselen met toets M)',
    coach: 'Coach:',
    voiceLabel: 'Stem:',
    speed: 'Spreektempo:',
    rates: { calm: 'rustig', normal: 'normaal', brisk: 'vlot' },
    sample: '▶ Proef',
    loading: '⏳ laden…',
    playing: '🔊 speelt',
    voiceError: (detail: string) => `Fout: ${detail}`,
    audioBlocked: 'Geluid geblokkeerd – klik één keer op de pagina',
    start: 'Training starten',
    fitnessHistory: 'Je conditieverloop',
    planSummary: (p) =>
      `<b>${p.label}</b> – ongeveer ${p.total} min, de coachboot roeit ${p.coachDist}.<br>` +
      `${p.warm} warming-up, ${p.main} hoofddeel` +
      (p.sprints ? ` met ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      `, ${p.cool} cooling-down.` +
      (p.target ? ` Hoofddoel: ${p.target.watt} W bij ${p.target.spm} halen/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Persoonlijk record voor deze training: ${p.best.time} · ${p.best.dist} – de paarse boot roeit het na.` : ''),
    testIntro: (p) =>
      `<b>Tredentest</b> – bepaalt hoeveel vermogen je maximaal haalt en stemt daarna alle trainingsplannen daarop af.<br>` +
      `5 min warming-up, daarna begint trede 1 met <b>${p.start} W</b>. Elke minuut komt er <b>${p.inc} W</b> bij (het tempo stijgt mee). Roei door tot je de trede niet meer kunt vasthouden – ` +
      `de test stopt vanzelf als je 15 s duidelijk onder het doel zit of stopt met roeien. Meestal duurt de test 8–12 minuten.<br>` +
      `<span class="muted" style="font-size:14px">Doe hem uitgerust en niet vlak na het eten, en alleen als je gezond bent – stop meteen bij duizeligheid, pijn op de borst of kortademigheid. De treden zijn gebaseerd op je ingestelde duurvermogen (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Conditietest', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Laatste trainingen', date: 'Datum', workout: 'Training', time: 'Tijd', distance: 'Afstand', avgW: 'Gem. W', technique: 'Techniek', points: 'Punten',
    aborted: ' (afgebroken)',
  },
  zones: {
    zone: 'Zone', watts: 'Watt', purpose: 'Waarvoor',
    list: [
      { name: 'Herstel', use: 'heel rustig, uitroeien' },
      { name: 'Duur', use: 'lange sessies, praten lukt nog – het grootste deel van de training' },
      { name: 'Tempo', use: 'vlot, hele zinnen worden lastig' },
      { name: 'Drempel', use: 'zwaar, 2–4 × 8–10 min' },
      { name: 'VO₂max', use: 'heel zwaar, 4–6 × 3 min' },
      { name: 'Anaeroob', use: 'sprints van 20–40 s' },
    ],
    upTo: (w: number) => `tot ${w} W`,
    over: (w: number) => `boven ${w} W`,
  },
  tests: { test: 'Test', map: 'Maximaal vermogen', ftp: 'Drempel (geschat)', change: 'Verschil' },
  training: {
    distLeft: (m: number) => `nog ${m} m`,
    timeLeft: (t: string) => `nog ${t}`,
    next: (label: string, w: number) => ` · daarna: ${label} (${w} W)`,
    nextFinish: ' · daarna: finish!',
    zone: { ok: 'op doel', warm: 'rustig inroeien', cool: 'rustig uitroeien', ready: 'klaar', pLow: 'meer druk', sLow: 'tempo omhoog', sHigh: 'rustiger, langer glijden', pHigh: 'iets rustiger' },
    target: 'Doel',
    guide: 'Richtwaarde',
    approx: 'ca. ',
    points: 'punten',
    streak: (n: number) => ` · reeks ${n}`,
    paused: 'Pauze',
    pausedHint: 'Verder roeien zet de training voort',
    waitTitle: 'Ga je gang –',
    waitHint: 'de eerste haal start de training',
    simulation: 'Simulatie:',
    easier: '− lichter',
    harder: '+ zwaarder',
    simLevel: (pct: number) => `${pct} % van het doel`,
    forceTitle: 'Krachtcurve laatste haal',
    technique: ' / 100 techniek',
    lastStroke: 'Je laatste haal',
    targetCurve: 'Doelcurve',
    prevStrokes: 'Vorige 3 halen',
    pacerTitle: 'Tempogever: de figuur roeit voor in het doeltempo (toets T toont/verbergt)',
    time: 'Tijd', remaining: 'Nog', distance: 'Afstand', power: 'Vermogen', pace: '/500 m', rate: 'Tempo', strokes: 'Halen', kcal: 'kcal',
    end: 'Training beëindigen',
    endConfirm: 'Training nu beëindigen?',
  },
  game: {
    sprintSoon: 'Sprint over 5 seconden!',
    hold: (w: number) => `Volhouden! ${w} W`,
    sprintDone: 'Sprint gehaald! +50',
    sprintMissed: 'Sprint voorbij – volgende keer meer druk!',
    segment: (label: string, w: number, spm: number) => `${label}: ${w} W · ${spm} halen/min`,
    connectionLost: 'Verbinding met de roeitrainer verbroken – opnieuw verbinden…',
    metronome: (mode: string) => `Metronoom: ${mode}`,
    tipInitial: 'De curve verschijnt na elke haal.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Zuivere curve</span> – benen, rug en armen werken goed samen. Precies zo doorgaan!',
    tipOff: 'Geen grove fout, maar de vorm wijkt nog af van het doel – vergelijk je curve met de gestippelde doelcurve.',
    focus: (n: number, short: string) => `Techniekfocus (${n} van de laatste 10 halen): ${short}`,
  },
  result: {
    done: 'Gelukt!',
    ended: 'Training gestopt',
    testTitle: (w: number) => `Conditietest: ${w} W`,
    testAborted: 'Conditietest afgebroken (te vroeg – pas vanaf trede 2 te beoordelen)',
    yourResult: 'Je resultaat',
    map: 'Maximaal vermogen (MAP)',
    ftp: 'Drempel (geschat)',
    steps: 'Treden gehaald',
    peak: 'Piek (1 haal)',
    maxRate: 'Max. tempo',
    sinceLast: 'Sinds vorige test',
    firstTest: 'eerste test',
    explain: '<b>Maximaal vermogen</b> = de hoogste trede die je hebt volgehouden (naar rato voor de begonnen minuut). De <b>drempel</b> (≈ 75 %) is het vermogen ' +
      'dat je ongeveer een uur zou kunnen volhouden. Daaruit volgen je trainingszones:',
    note: 'Je conditie meet je het best aan jezelf: herhaal de test elke 4–6 weken onder dezelfde omstandigheden. De wattwaarden van de WP1000 zijn geschat uit de ' +
      'kalibratie en niet direct vergelijkbaar met een Concept2 of andere toestellen – maar veranderingen van test tot test zijn wel zinvol.',
    cards: { time: 'Tijd', distance: 'Afstand', avgPower: 'Gem. vermogen', avgPace: 'Gem. /500 m', avgRate: 'Gem. tempo', strokes: 'Halen', kcal: 'kcal', points: 'Punten', inZone: 'Op doel', avgTechnique: 'Gem. techniek' },
    bestStroke: 'Je beste haal (techniek)',
    segments: 'Onderdelen',
    segment: 'Onderdeel', target: 'Doel', actual: 'Werkelijk (gem.)', inZone: 'op doel',
    back: 'Terug naar de keuze',
    tipBest: (score: number) => `Beste haal: ${score} / 100. `,
    tipTop: (text: string) => `Meest voorkomend: ${text}`,
    tipNone: 'Geen terugkerende techniekfouten – sterk!',
    tipNoCurves: 'Geen krachtcurves ontvangen.',
    refFromTest: (ref: number, cur: number) => `Trainingsplannen op dit resultaat afstemmen: duurvermogen ${ref} W (was ${cur} W)`,
    refFromTestSaved: 'Opgeslagen ✓ – alle plannen gebruiken nu je testwaarden',
    refAdjust: (sug: number, cur: number) => `Duurvermogen aanpassen naar ${sug} W (was ${cur} W)`,
    refSaved: 'Opgeslagen ✓',
  },
  chart: {
    regions: { legs: 'Benen', back: 'Rug', arms: 'Armen' },
    noStroke: 'Nog geen haal – de curve verschijnt na elke haal',
    target: 'Doel',
    peak: (n: number, pct: number) => `Piek ${n} N bij ${pct} %`,
    hoverTarget: (n: number) => ` · doel ${n} N`,
  },
  pacer: {
    paused: 'Pauze',
    ready: 'Klaar – de eerste haal start',
    catch: 'HAAL!',
    forward: 'oprijden…',
    drive: 'Haal',
    recovery: 'rustig oprijden',
    rate: 'Tempo',
    you: 'Jij',
  },
  scene: { best: 'Record', coach: 'Coach', you: 'Jij', zoomed: (m: number) => `Weergave: ${m} m (uitgezoomd)` },
  metro: { modes: metroModes, stroke: 'Haal.', strokeDrill: 'Haal!', and: 'en' },
  voices: {
    online: 'Natuurlijke stemmen (online, aanbevolen)',
    local: 'Offline stemmen (Piper)',
    browser: 'Browserstemmen',
    fallback: 'Standaardstem',
    male: 'man',
    female: 'vrouw',
    traits: { natural: 'heel natuurlijk', clear: 'helder', young: 'jong', deep: 'diep en luid', brisk: 'kordaat', calm: 'rustig' },
    drill: 'Drilinstructeur',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Coachboot:',
    title: 'Hoe fel de coachboot tegen je racet. Gangmaker roeit precies volgens plan, zoals vroeger.',
    /** aggressiveness 0–3 */
    levels: ['Gangmaker', 'Rustig', 'Fanatiek', 'Hard (met aanvallen)'],
    overtaken: (n: number) => `Ingehaald! +${n} punten`,
    /** spoken lines per coach style */
    friendly: { overtake: ['Ingehaald! Mooi, hou me nu achter je.', 'Je bent me voorbij! Hou die voorsprong vast!'], attack: ['Ik versnel nu – ga mee als je kunt!', 'Let op, ik val aan. Blijf erbij!'], passed: ['Ik ben je voorbij. Haal me terug!', 'Ik lig voor – vecht terug!'] } satisfies OpponentLines,
    drill: { overtake: ['Ingehaald! Laat me er niet meer langs!', 'Je bent me voorbij! Niet verslappen!'], attack: ['Ik kom je halen!', 'Aanval! Hou stand!'], passed: ['Te traag! Ik ben je voorbij!', 'Zie je mijn achtersteven? Kom me halen!'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Vriendelijke coach', drill: 'Drilinstructeur' },
  heartRate: {
    title: 'Hartslag',
    connect: 'Hartslagband verbinden',
    /** connection status when the strap has no name */
    device: 'hartslagband',
    tip: 'Optioneel: elke Bluetooth-borstband met het standaard hartslagsignaal (bijv. Polar H10, Garmin HRM). De training werkt ook zonder.',
    maxHr: 'Maximale hartslag',
    birthYear: 'Geboortejaar',
    maxEstimated: (n: number) => `Geschat maximum: ${n} bpm (208 − 0,7 × leeftijd)`,
    maxSet: (n: number) => `Zones op basis van ${n} bpm`,
    noMax: 'Vul je geboortejaar of maximale hartslag in om de hartslagzones te zien.',
    bpm: 'bpm',
    avg: 'Gem. hartslag',
    max: 'Hoogste hartslag',
    history: 'Hartslag gem. / max',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Heel licht', 'Licht', 'Gemiddeld', 'Zwaar', 'Maximaal'],
    lost: 'Hartslagband verbroken – opnieuw verbinden …',
  },
  coach,
};

export default nl;
