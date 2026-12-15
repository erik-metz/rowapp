/** Polish. */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

/** "1 wat", "22 waty", "25 watów" – Polish plural forms for spoken numbers. */
const W = (n: number) => {
  const d = n % 10, h = n % 100;
  return `${n} ${n === 1 ? 'wat' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'waty' : 'watów'}`;
};

const segName: Record<SegName, string> = {
  warm: 'Rozgrzewka', base: 'Tempo ciągłe', build: 'Przyspieszenie', sprint: 'Sprint', work: 'Odcinek', rest: 'Odpoczynek', cool: 'Schłodzenie', step: 'Stopień',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'wcześniej przyłóż siłę', text: '<b>Niepewny start:</b> Siła przychodzi za późno. Nie ciągnij mocniej – przyłóż tę samą siłę wcześniej: złap uchwyt i od razu odepchnij się nogami, bez rozpędzania.',
    say: ['Nie mocniej, tylko wcześniej. Odepchnij się nogami od razu na początku.', 'Ta sama siła, ale od samego początku ruchu.'] },
  latePeak: { short: 'wcześniej nogami', text: '<b>Szczyt siły przychodzi późno:</b> Odpychaj się nogami wcześniej i bardziej dynamicznie, zamiast zaczynać od pleców.',
    say: ['Wcześniej nogami. Ruch zaczyna się od nóg, nie od pleców.', 'Więcej nóg na początku. Ręce jeszcze proste.'] },
  earlyDrop: { short: 'utrzymaj nacisk po nogach', text: '<b>Siła spada po nogach:</b> Wcześniej otwórz tułów i utrzymaj nacisk, aż przejmą go ręce.',
    say: ['Po nogach otwórz tułów i utrzymaj nacisk.', 'Nie odpuszczaj, gdy nogi są proste. Odchyl się i ciągnij dalej.'] },
  dip: { short: 'płynne przejście nogi → plecy', text: '<b>Dołek w środku:</b> Przejście od nóg do tułowia nie jest płynne. Otwieraj tułów, gdy nogi jeszcze pchają.',
    say: ['Płynne przejście. Otwieraj tułów, gdy nogi jeszcze pchają.', 'Bez przerwy między nogami a tułowiem. Wszystko jednym ruchem.'] },
  abruptEnd: { short: 'dociągnij rękami', text: '<b>Siła urywa się nagle:</b> Aktywnie dociągnij ręce aż do ciała, zamiast przerywać ruch.',
    say: ['Na końcu dociągnij ręce do brzucha.', 'Dokończ ruch do końca. Dłonie do ciała.'] },
  jagged: { short: 'równy nacisk', text: '<b>Nierówna krzywa:</b> Buduj nacisk równo i pod kontrolą, bez szarpania.',
    say: ['Ciągnij równo, nie szarp.'] },
  rushed: { short: 'spokojniejszy powrót', text: '<b>Za szybko do przodu:</b> Powrót powinien trwać mniej więcej dwa razy dłużej niż ruch roboczy. Najpierw ręce, potem tułów, dopiero potem ugnij nogi.',
    say: ['Spokojniej do przodu. Najpierw ręce, potem tułów, potem nogi.', 'Więcej czasu na powrót. Najpierw odsuń ręce, potem powoli jedź do przodu.'] },
  armsEarly: { short: 'ręce proste', text: '<b>Ręce ciągną za wcześnie:</b> Na początku prawie nie ma siły. Trzymaj ręce proste, aż nogi będą prawie wyprostowane.',
    say: ['Ręce proste, aż nogi się wyprostują. Dopiero wtedy ciągnij rękami.'] },
};

const friendly: Phrases = {
  ready: () => 'Trening gotowy. Pierwszy ruch uruchamia zegar.',
  go: (s: Segment) => `Zaczynamy. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Rozgrzewka. Bardzo spokojnie, tempo ${s.spm}, około ${W(s.watt)}.` : s.kind === 'step' ? (s.n === 1 ? `Test się zaczyna. Stopień 1. ${W(s.watt)}. Co minutę będzie trochę trudniej.` : `Stopień ${s.n}. ${W(s.watt)}.`)
    : `${segName[s.kind]}. Tempo ${s.spm}. Moc ${W(s.watt)}.`,
  testLow: (s: Segment) => [`Trzymaj! ${W(s.watt)}. Jeszcze się nie poddawaj.`, `Nie odpuszczaj! Mocno nogami. ${W(s.watt)}.`],
  testEnd: (w: number) => `Test zakończony. Twoja moc maksymalna: ${W(w)}. Teraz kilka minut spokojnego wiosłowania.`,
  sprintSoon: (s: Segment) => `Sprint za 5 sekund. Tempo ${s.spm}. Moc ${W(s.watt)}.`,
  sprintDone: () => 'Sprint zaliczony. Dobra robota.',
  sprintMiss: () => 'Koniec sprintu. Następnym razem trochę więcej nacisku.',
  finish: () => 'Udało się! Świetny trening.',
  aborted: () => 'Trening zakończony.',
  pLow: (s: Segment) => [`Więcej nacisku. Cel: ${W(s.watt)}.`, `Mocniej odpychaj się nogami. ${W(s.watt)}.`],
  sLow: (s: Segment) => [`Podnieś tempo do ${s.spm}.`, `Trochę szybciej do przodu. Tempo ${s.spm}.`],
  sHigh: (s: Segment) => [`Spokojniej. Tempo ${s.spm}. Daj łódce popłynąć.`, `Mniej ruchów, za to mocniej. Tempo ${s.spm}.`],
  pHigh: (s: Segment) => [`Trochę luźniej. ${W(s.watt)} wystarczy.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Bardzo czysty ruch. Tak trzymaj.', 'Dobra krzywa. Właśnie tak.', 'Ładny rytm. Utrzymaj go.'],
  test: () => `Sprint za 5 sekund. Tempo 27. Moc ${W(81)}. Wcześniej nogami.`,
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Nie mocniej, wcześniej! Nogi od razu na początku!', 'Ta sama siła, ale natychmiast! Bez rozpędzania!'],
  latePeak: ['Wcześniej nogami! Ruch zaczyna się od nóg, nie od pleców!', 'Najpierw nogi! Ile razy mam to powtarzać?'],
  earlyDrop: ['Nie mięknij po nogach! Tułów w tył i ciągnij!', 'Trzymaj nacisk! Do końca, nie do połowy!'],
  dip: ['Jeden ruch, jedno pociągnięcie! Bez przerwy między nogami a tułowiem!', 'Płynnie! Otwieraj tułów, gdy nogi jeszcze pchają!'],
  abruptEnd: ['Dociągnij do brzucha! Tu nie ma półśrodków!', 'Ręce do końca! Całkiem! Do ciała!'],
  jagged: ['Ciągnij równo! Nie szarp jak nowicjusz!'],
  rushed: ['Nie gnaj do przodu! Ręce, tułów, potem nogi! W tej kolejności!', 'Spokojnie do przodu! Siła jest w ruchu roboczym, nie w powrocie!'],
  armsEarly: ['Ręce proste! Najpierw nogi, potem ręce! Szkolenie podstawowe!'],
};

const drill: Phrases = {
  ready: () => 'Baczność! Na wózki! Pierwszy ruch uruchamia zegar. Zaczynamy spokojnie.',
  go: (s: Segment) => s.kind === 'warm' ? 'Naprzód marsz! Spokojne wiosłowanie, rozgrzewamy mięśnie.' : `Dalej, dalej, dalej! ${segName[s.name]}! Naprzód marsz!`,
  seg: (s: Segment) => ({
    warm: `Rozgrzewka. Tempo ${s.spm}, około ${W(s.watt)}. Spokojnie, jeszcze bez siłowania.`,
    base: `Tempo ciągłe! Tempo ${s.spm}! ${W(s.watt)}! Bez wymówek!`,
    work: `Odcinek! Tempo ${s.spm}! ${W(s.watt)}! Teraz się pracuje!`,
    sprint: `Sprint! Tempo ${s.spm}! ${W(s.watt)}! Daj z siebie wszystko!`,
    rest: `Odpoczynek! Tempo ${s.spm}. Oddychaj, ale nie leniuchuj!`,
    cool: `Schłodzenie. Tempo ${s.spm}. Spokojnie wywiosłuj. Należy ci się.`,
    step: s.n === 1 ? `Test się zaczyna! Stopień 1! ${W(s.watt)}! Co minutę dokładamy!` : `Stopień ${s.n}! ${W(s.watt)}! Dalej!`,
  })[s.kind],
  testLow: (s: Segment) => [`Trzymaj! ${W(s.watt)}! Teraz się nie poddajesz!`, `Zaciśnij zęby! ${W(s.watt)}! Ból to słabość opuszczająca ciało!`],
  testEnd: (w: number) => `Koniec testu! ${W(w)} mocy maksymalnej! Teraz spokojnie wywiosłuj, rekrucie!`,
  sprintSoon: (s: Segment) => `Sprint za 5 sekund! Przygotuj się! ${W(s.watt)}, tempo ${s.spm}!`,
  sprintDone: () => 'Sprint zaliczony! Nieźle, rekrucie!',
  sprintMiss: () => 'To nie był sprint, to był spacerek! Przy następnym chcę zobaczyć więcej!',
  finish: () => 'Udało się! Dobra robota, rekrucie! Rozejść się!',
  aborted: () => 'Poddajesz się? Zapamiętam to sobie!',
  pLow: (s: Segment) => [`Więcej nacisku! ${W(s.watt)}! To nie jest podwieczorek!`, `Nogi! Odepchnij tę wodę! ${W(s.watt)}!`, `To wszystko? Chcę zobaczyć ${W(s.watt)}!`],
  sLow: (s: Segment) => [`Szybciej! Tempo ${s.spm}! Raz, raz!`, `Tempo! ${s.spm}! Nie zasypiaj!`],
  sHigh: (s: Segment) => [`Nie gnaj! Tempo ${s.spm}! Siła, nie nerwy!`, `Wolniej do przodu! Tempo ${s.spm}! Nikt cię nie goni!`],
  pHigh: (s: Segment) => [`Spokojnie, tygrysie! ${W(s.watt)} wystarczy. Zostaw to na sprint!`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['Czysto! Tak chcę to widzieć!', 'Tak jest! Dokładnie tak dalej!', 'To jest ruch! Tak trzymaj!'],
  test: () => 'Sprint za 5 sekund! Przygotuj się! Więcej nacisku! To nie jest podwieczorek!',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Spokojnie, bez stresu. Tempo około ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Zacznij powoli. To jeszcze rozgrzewka.' : 'Spokojnie wywiosłuj, już nie dociskaj.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Lekko', text: 'Swobodnie, spokojny rytm, kilka krótkich przyspieszeń' },
  mod: { name: 'Umiarkowanie', text: 'Równe tempo ciągłe z regularnymi 30-sekundowymi sprintami' },
  hard: { name: 'Mocno', text: 'Odcinki powyżej mocy bazowej i mocne sprinty' },
};

const metroModes: Record<MetroMode, string> = { off: 'Wył.', click: 'Klik', stroke: '„Ciągnij!”', andStroke: '„I – ciągnij!”' };

const pl: Messages = {
  app: {
    subtitle: 'Trening z łodzią trenera, sprintami i analizą krzywej siły dla twojego WP1000',
    description: 'Trening wioślarski jako gra – łódź trenera, sprinty i analiza krzywej siły dla inteligentnego wodnego ergometru',
    language: 'Język',
  },
  conn: {
    idle: 'brak połączenia',
    searching: 'wyszukiwanie…',
    connecting: 'łączenie…',
    connected: (name: string) => `połączono z ${name}`,
    device: 'ergometrem',
    failed: 'połączenie nieudane – spróbuj ponownie',
    lost: 'utracono połączenie – ponowne łączenie…',
    sim: 'symulacja aktywna',
    noBluetooth: 'Ta przeglądarka nie obsługuje Web Bluetooth. Użyj Chrome (w Brave włącz brave://flags/#brave-web-bluetooth-api).',
  },
  setup: {
    machine: 'Ergometr wioślarski',
    connect: 'Połącz z ergometrem',
    simulate: 'Wypróbuj bez urządzenia (symulacja)',
    tip: 'Wskazówka: najpierw raz pociągnij uchwyt, żeby obudzić ESP32. Zamknij aplikację ESP Rowing Monitor w innych kartach.',
    workout: 'Trening',
    byTime: 'Na czas',
    byDistance: 'Na dystans',
    fitnessTest: 'Test wydolności',
    customValue: 'własna wartość',
    minutes: 'minut',
    metres: 'metrów',
    plan: 'Twój plan',
    legendWork: 'Sprint / odcinek',
    refLabel: 'Twoja moc bazowa (umiarkowana):',
    refNote: 'W – z niej liczone są wszystkie cele. Najdokładniej wyznacza ją test wydolności.',
    best: 'Ścigaj się z moim rekordem (jeśli jest)',
    voice: 'Komunikaty głosowe',
    metronome: 'Metronom:',
    metronomeTitle: 'Wybija docelowe tempo (w trakcie treningu przełączasz klawiszem M)',
    coach: 'Trener:',
    voiceLabel: 'Głos:',
    speed: 'Szybkość mowy:',
    rates: { calm: 'spokojnie', normal: 'normalnie', brisk: 'szybko' },
    sample: '▶ Odsłuchaj',
    loading: '⏳ ładowanie…',
    playing: '🔊 odtwarzanie',
    voiceError: (detail: string) => `Błąd: ${detail}`,
    audioBlocked: 'Dźwięk zablokowany – kliknij raz na stronie',
    start: 'Rozpocznij trening',
    fitnessHistory: 'Twoje postępy',
    planSummary: (p) =>
      `<b>${p.label}</b> – około ${p.total} min, łódź trenera pokonuje ${p.coachDist}.<br>` +
      `${p.warm} rozgrzewki, ${p.main} części głównej` +
      (p.sprints ? ` z ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      `, ${p.cool} schłodzenia.` +
      (p.target ? ` Główny cel: ${p.target.watt} W przy ${p.target.spm} ruchach/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Rekord na tym treningu: ${p.best.time} · ${p.best.dist} – fioletowa łódź płynie jego śladem.` : ''),
    testIntro: (p) =>
      `<b>Test stopniowany</b> – sprawdza, jaką maksymalną moc osiągasz, a potem dopasowuje do niej wszystkie plany treningowe.<br>` +
      `5 min rozgrzewki, potem stopień 1 zaczyna się od <b>${p.start} W</b>. Co minutę dochodzi <b>${p.inc} W</b> (tempo też rośnie). Wiosłuj, dopóki dasz radę utrzymać stopień – ` +
      `test kończy się sam, gdy przez 15 s jesteś wyraźnie poniżej celu albo przestajesz wiosłować. Zwykle test trwa 8–12 minut.<br>` +
      `<span class="muted" style="font-size:14px">Wykonuj go po odpoczynku, nie tuż po jedzeniu, i tylko w dobrym zdrowiu – przerwij natychmiast przy zawrotach głowy, bólu w klatce piersiowej lub duszności. Stopnie zależą od ustawionej mocy bazowej (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Test wydolności', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Ostatnie treningi', date: 'Data', workout: 'Trening', time: 'Czas', distance: 'Dystans', avgW: 'Śr. W', technique: 'Technika', points: 'Punkty',
    aborted: ' (przerwany)',
  },
  zones: {
    zone: 'Strefa', watts: 'Waty', purpose: 'Do czego',
    list: [
      { name: 'Regeneracja', use: 'bardzo lekko, wywiosłowanie' },
      { name: 'Baza tlenowa', use: 'długie sesje, da się rozmawiać – większość treningu' },
      { name: 'Tempo', use: 'żwawo, całe zdania stają się trudne' },
      { name: 'Próg', use: 'ciężko, 2–4 × 8–10 min' },
      { name: 'VO₂max', use: 'bardzo ciężko, 4–6 × 3 min' },
      { name: 'Beztlenowa', use: 'sprinty 20–40 s' },
    ],
    upTo: (w: number) => `do ${w} W`,
    over: (w: number) => `powyżej ${w} W`,
  },
  tests: { test: 'Test', map: 'Moc maksymalna', ftp: 'Próg (szacunkowo)', change: 'Zmiana' },
  training: {
    distLeft: (m: number) => `jeszcze ${m} m`,
    timeLeft: (t: string) => `jeszcze ${t}`,
    next: (label: string, w: number) => ` · potem: ${label} (${w} W)`,
    nextFinish: ' · potem: meta!',
    zone: { ok: 'w celu', warm: 'spokojna rozgrzewka', cool: 'spokojne schłodzenie', ready: 'gotowe', pLow: 'więcej nacisku', sLow: 'podnieś tempo', sHigh: 'spokojniej, dłuższy poślizg', pHigh: 'trochę luźniej' },
    target: 'Cel',
    guide: 'Orientacyjnie',
    approx: 'ok. ',
    points: 'pkt',
    streak: (n: number) => ` · seria ${n}`,
    paused: 'Pauza',
    pausedHint: 'Wiosłuj dalej, aby kontynuować trening',
    waitTitle: 'Do dzieła –',
    waitHint: 'pierwszy ruch rozpoczyna trening',
    simulation: 'Symulacja:',
    easier: '− lżej',
    harder: '+ mocniej',
    simLevel: (pct: number) => `${pct} % celu`,
    forceTitle: 'Krzywa siły – ostatni ruch',
    technique: ' / 100 technika',
    lastStroke: 'Twój ostatni ruch',
    targetCurve: 'Krzywa docelowa',
    prevStrokes: 'Poprzednie 3 ruchy',
    pacerTitle: 'Taktomierz: postać wiosłuje w docelowym tempie (klawisz T pokazuje/ukrywa)',
    time: 'Czas', remaining: 'Zostało', distance: 'Dystans', power: 'Moc', pace: '/500 m', rate: 'Tempo', strokes: 'Ruchy', kcal: 'kcal',
    end: 'Zakończ trening',
    endConfirm: 'Zakończyć trening teraz?',
  },
  game: {
    sprintSoon: 'Sprint za 5 sekund!',
    hold: (w: number) => `Trzymaj! ${w} W`,
    sprintDone: 'Sprint zaliczony! +50',
    sprintMissed: 'Koniec sprintu – następnym razem więcej nacisku!',
    segment: (label: string, w: number, spm: number) => `${label}: ${w} W · ${spm} ruchów/min`,
    connectionLost: 'Utracono połączenie z ergometrem – ponowne łączenie…',
    metronome: (mode: string) => `Metronom: ${mode}`,
    tipInitial: 'Krzywa pojawia się po każdym ruchu.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Czysta krzywa</span> – nogi, plecy i ręce dobrze ze sobą współpracują. Dokładnie tak dalej!',
    tipOff: 'Bez poważnych błędów, ale kształt wciąż odbiega od celu – porównaj swoją krzywą z przerywaną krzywą docelową.',
    focus: (n: number, short: string) => `Fokus techniczny (${n} z ostatnich 10 ruchów): ${short}`,
  },
  result: {
    done: 'Udało się!',
    ended: 'Trening zakończony',
    testTitle: (w: number) => `Test wydolności: ${w} W`,
    testAborted: 'Test przerwany (za wcześnie – ocena możliwa dopiero od stopnia 2)',
    yourResult: 'Twój wynik',
    map: 'Moc maksymalna (MAP)',
    ftp: 'Próg (szacunkowo)',
    steps: 'Ukończone stopnie',
    peak: 'Szczyt (1 ruch)',
    maxRate: 'Maks. tempo',
    sinceLast: 'Od ostatniego testu',
    firstTest: 'pierwszy test',
    explain: '<b>Moc maksymalna</b> = najwyższy utrzymany stopień (proporcjonalnie za rozpoczętą minutę). <b>Próg</b> (≈ 75 %) to moc, ' +
      'którą da się utrzymać przez mniej więcej godzinę. Z niego wynikają twoje strefy treningowe:',
    note: 'Formę najlepiej mierzyć względem samego siebie: powtarzaj test co 4–6 tygodni w tych samych warunkach. Waty WP1000 są szacowane na podstawie ' +
      'kalibracji i nie da się ich bezpośrednio porównać z Concept2 czy innymi urządzeniami – ale zmiany między testami są miarodajne.',
    cards: { time: 'Czas', distance: 'Dystans', avgPower: 'Śr. moc', avgPace: 'Śr. /500 m', avgRate: 'Śr. tempo', strokes: 'Ruchy', kcal: 'kcal', points: 'Punkty', inZone: 'W celu', avgTechnique: 'Śr. technika' },
    bestStroke: 'Twój najlepszy ruch (technika)',
    segments: 'Odcinki',
    segment: 'Odcinek', target: 'Cel', actual: 'Faktycznie (śr.)', inZone: 'w celu',
    back: 'Powrót do wyboru',
    tipBest: (score: number) => `Najlepszy ruch: ${score} / 100. `,
    tipTop: (text: string) => `Najczęstszy temat: ${text}`,
    tipNone: 'Brak powtarzających się błędów technicznych – świetnie!',
    tipNoCurves: 'Nie odebrano krzywych siły.',
    refFromTest: (ref: number, cur: number) => `Dopasuj plany do tego wyniku: moc bazowa ${ref} W (dotąd ${cur} W)`,
    refFromTestSaved: 'Zapisano ✓ – wszystkie plany używają teraz wyników testu',
    refAdjust: (sug: number, cur: number) => `Zmień moc bazową na ${sug} W (dotąd ${cur} W)`,
    refSaved: 'Zapisano ✓',
  },
  chart: {
    regions: { legs: 'Nogi', back: 'Plecy', arms: 'Ręce' },
    noStroke: 'Jeszcze brak ruchu – krzywa pojawia się po każdym ruchu',
    target: 'Cel',
    peak: (n: number, pct: number) => `Szczyt ${n} N przy ${pct} %`,
    hoverTarget: (n: number) => ` · cel ${n} N`,
  },
  pacer: {
    paused: 'Pauza',
    ready: 'Gotowe – pierwszy ruch startuje',
    catch: 'CIĄGNIJ!',
    forward: 'do przodu…',
    drive: 'Ruch',
    recovery: 'spokojny powrót',
    rate: 'Tempo',
    you: 'Ty',
  },
  scene: { best: 'Rekord', coach: 'Trener', you: 'Ty', zoomed: (m: number) => `Widok: ${m} m (oddalony)` },
  metro: { modes: metroModes, stroke: 'Ciągnij.', strokeDrill: 'Ciągnij!', and: 'i' },
  voices: {
    online: 'Naturalne głosy (online, zalecane)',
    local: 'Głosy offline (Piper)',
    browser: 'Głosy przeglądarki',
    fallback: 'Głos domyślny',
    male: 'męski',
    female: 'żeński',
    traits: { natural: 'bardzo naturalny', clear: 'wyraźny', young: 'młody', deep: 'niski i donośny', brisk: 'energiczny', calm: 'spokojny' },
    drill: 'Instruktor musztry',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Łódź trenera:',
    title: 'Jak mocno łódź trenera się z tobą ściga. Pacemaker wiosłuje dokładnie według planu, jak dotąd.',
    /** aggressiveness 0–3 */
    levels: ['Pacemaker', 'Spokojnie', 'Ambitnie', 'Ostro (z atakami)'],
    overtaken: (n: number) => `Prowadzisz! +${n} pkt`,
    /** spoken lines per coach style */
    friendly: { overtake: ['Jesteś przede mną! Świetnie, trzymaj mnie teraz za sobą.', 'Prowadzisz! Utrzymaj przewagę!'], attack: ['Teraz przyspieszam – wiosłuj ze mną, jeśli dasz radę!', 'Uwaga, atakuję. Trzymaj się mnie!'], passed: ['Wyprzedzam cię. Odzyskaj prowadzenie!', 'Jestem z przodu – walcz!'] } satisfies OpponentLines,
    drill: { overtake: ['Prowadzisz! Nie waż się mnie przepuścić!', 'Jesteś z przodu! Nie odpuszczaj!'], attack: ['Idę po ciebie!', 'Atak! Trzymaj się!'], passed: ['Za wolno! Wyprzedzam cię!', 'Widzisz moją rufę? Chodź po nią!'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Życzliwy trener', drill: 'Instruktor musztry' },
  heartRate: {
    title: 'Tętno',
    connect: 'Połącz pas na klatkę',
    /** connection status when the strap has no name */
    device: 'pas na klatkę',
    tip: 'Opcjonalnie: dowolny pas Bluetooth na klatkę piersiową ze standardowym sygnałem tętna (np. Polar H10, Garmin HRM). Trening działa także bez niego.',
    maxHr: 'Tętno maksymalne',
    birthYear: 'Rok urodzenia',
    maxEstimated: (n: number) => `Szacowane maksimum: ${n} bpm (208 − 0,7 × wiek)`,
    maxSet: (n: number) => `Strefy na podstawie ${n} bpm`,
    noMax: 'Podaj rok urodzenia lub tętno maksymalne, aby zobaczyć strefy tętna.',
    bpm: 'bpm',
    avg: 'Śr. tętno',
    max: 'Najwyższe tętno',
    history: 'Tętno śr. / maks.',
    /** short zone label in the workout display */
    zone: (n: number) => `S${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Bardzo lekko', 'Lekko', 'Umiarkowanie', 'Ciężko', 'Maksymalnie'],
    lost: 'Pas rozłączony – łączenie ponownie …',
  },
  coach,
};

export default pl;
