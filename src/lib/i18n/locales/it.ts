/** Italian. */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: 'Riscaldamento', base: 'Ritmo costante', build: 'Progressione', sprint: 'Sprint', work: 'Lavoro', rest: 'Recupero', cool: 'Defaticamento', step: 'Gradino',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'spinta prima', text: '<b>Partenza esitante:</b> La forza arriva tardi. Non tirare più forte: applica la stessa forza prima. Afferra l’impugnatura e spingi subito con le gambe, senza prendere la rincorsa.',
    say: ['Non più forte, solo prima. Spingi con le gambe subito all’attacco.', 'Stessa forza, ma dall’inizio della passata.'] },
  latePeak: { short: 'prima con le gambe', text: '<b>Il picco di forza arriva tardi:</b> Spingi prima e in modo più esplosivo con le gambe, invece di cominciare tirando con la schiena.',
    say: ['Spingi prima con le gambe. La passata comincia con le gambe, non con la schiena.', 'Più gambe all’inizio. Braccia ancora distese.'] },
  earlyDrop: { short: 'tenere la pressione dopo le gambe', text: '<b>La forza cala dopo le gambe:</b> Apri il busto prima e tieni la pressione finché subentrano le braccia.',
    say: ['Dopo le gambe, apri il busto e tieni la pressione.', 'Non mollare quando le gambe sono distese. Busto indietro e continua a tirare.'] },
  dip: { short: 'passaggio fluido gambe → schiena', text: '<b>Avvallamento a metà:</b> Il passaggio da gambe a busto non è fluido. Apri il busto mentre le gambe spingono ancora.',
    say: ['Passaggio fluido. Apri il busto mentre le gambe spingono ancora.', 'Nessuna pausa tra gambe e busto. Un unico movimento.'] },
  abruptEnd: { short: 'chiudere con le braccia', text: '<b>La forza si interrompe di colpo:</b> Porta attivamente le braccia fino al corpo invece di troncare la passata.',
    say: ['Alla fine porta le braccia fino alla pancia.', 'Finisci la passata fino in fondo. Mani al corpo.'] },
  jagged: { short: 'pressione uniforme', text: '<b>Curva irregolare:</b> Costruisci la pressione in modo uniforme e controllato, senza strappi.',
    say: ['Tira in modo uniforme, senza strappi.'] },
  rushed: { short: 'ripresa più calma', text: '<b>Troppo veloce in avanti:</b> La ripresa dovrebbe durare circa il doppio della passata. Prima escono le mani, poi il busto, poi pieghi le gambe.',
    say: ['Ripresa più calma. Prima le mani, poi il busto, poi le gambe.', 'Più tempo nella ripresa. Prima allontana le mani, poi avanza piano.'] },
  armsEarly: { short: 'braccia distese', text: '<b>Le braccia tirano troppo presto:</b> All’inizio arriva poca forza. Tieni le braccia distese finché le gambe sono quasi tese.',
    say: ['Braccia distese finché le gambe sono tese. Solo allora tira con le braccia.'] },
};

const friendly: Phrases = {
  ready: () => 'Allenamento pronto. La prima passata fa partire il cronometro.',
  go: (s: Segment) => `Si parte. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Riscaldamento. Tranquillo, cadenza ${s.spm}, circa ${s.watt} watt.` : s.kind === 'step' ? (s.n === 1 ? `Il test comincia. Gradino 1. ${s.watt} watt. Ogni minuto si sale un po’.` : `Gradino ${s.n}. ${s.watt} watt.`)
    : `${segName[s.kind]}. Cadenza ${s.spm}. Potenza ${s.watt} watt.`,
  testLow: (s: Segment) => [`Tieni duro! ${s.watt} watt. Non mollare adesso.`, `Resisti! Spingi forte con le gambe. ${s.watt} watt.`],
  testEnd: (w: number) => `Test finito. La tua potenza massima: ${w} watt. Ora qualche minuto di voga tranquilla.`,
  sprintSoon: (s: Segment) => `Sprint tra 5 secondi. Cadenza ${s.spm}. Potenza ${s.watt} watt.`,
  sprintDone: () => 'Sprint riuscito. Bravo.',
  sprintMiss: () => 'Sprint finito. La prossima volta un po’ più di pressione.',
  finish: () => 'Fatto! Ottimo allenamento.',
  aborted: () => 'Allenamento terminato.',
  pLow: (s: Segment) => [`Più pressione. Obiettivo ${s.watt} watt.`, `Spingi più forte con le gambe. ${s.watt} watt.`],
  sLow: (s: Segment) => [`Alza la cadenza a ${s.spm}.`, `Un po’ più svelto in avanti. Cadenza ${s.spm}.`],
  sHigh: (s: Segment) => [`Con calma. Cadenza ${s.spm}. Lascia scorrere di più.`, `Meno colpi, ma più forti. Cadenza ${s.spm}.`],
  pHigh: (s: Segment) => [`Rallenta un po’. Bastano ${s.watt} watt.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Passata molto pulita. Continua così.', 'Bella curva. Proprio così.', 'Bel ritmo. Tienilo.'],
  test: () => 'Sprint tra 5 secondi. Cadenza 27. Potenza 81 watt. Spingi prima con le gambe.',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Non più forte, prima! Gambe all’attacco, subito!', 'Stessa forza, ma subito! Niente rincorsa!'],
  latePeak: ['Prima con le gambe! La passata comincia con le gambe, non con la schiena!', 'Gambe prima! Quante volte te lo devo dire?'],
  earlyDrop: ['Non afflosciarti dopo le gambe! Busto indietro e tira!', 'Tieni la pressione! Fino in fondo, non a metà!'],
  dip: ['Una passata, un movimento! Nessuna pausa tra gambe e busto!', 'Fluido! Apri il busto mentre le gambe spingono!'],
  abruptEnd: ['Tira fino alla pancia! Qui non si fanno le cose a metà!', 'Braccia fino in fondo! Tutte! Fino al corpo!'],
  jagged: ['Tira uniforme! Niente strappi da principiante!'],
  rushed: ['Non correre in avanti! Mani, busto, poi gambe! In quest’ordine!', 'Calma in avanti! La forza va nella passata, non nella ripresa!'],
  armsEarly: ['Braccia distese! Prima le gambe, poi le braccia! Addestramento di base!'],
};

const drill: Phrases = {
  ready: () => 'Attenti! Ai carrelli! La prima passata fa partire il cronometro. Si comincia piano.',
  go: (s: Segment) => s.kind === 'warm' ? 'Avanti, marsch! Voga leggera, scaldiamo i muscoli.' : `Forza, forza, forza! ${segName[s.name]}! Avanti, marsch!`,
  seg: (s: Segment) => ({
    warm: `Riscaldamento. Cadenza ${s.spm}, circa ${s.watt} watt. Tranquillo, non spingere ancora.`,
    base: `Ritmo costante! Cadenza ${s.spm}! ${s.watt} watt! Niente scuse!`,
    work: `Lavoro! Cadenza ${s.spm}! ${s.watt} watt! Adesso si lavora!`,
    sprint: `Sprint! Cadenza ${s.spm}! ${s.watt} watt! Dai tutto quello che hai!`,
    rest: `Recupero! Cadenza ${s.spm}. Respira, ma non dormire!`,
    cool: `Defaticamento. Cadenza ${s.spm}. Voga leggera. Te lo sei meritato.`,
    step: s.n === 1 ? `Il test comincia! Gradino 1! ${s.watt} watt! Ogni minuto aumentiamo!` : `Gradino ${s.n}! ${s.watt} watt! Avanti!`,
  })[s.kind],
  testLow: (s: Segment) => [`Tieni duro! ${s.watt} watt! Adesso non molli!`, `Stringi i denti! ${s.watt} watt! Il dolore è la debolezza che lascia il corpo!`],
  testEnd: (w: number) => `Test finito! ${w} watt di potenza massima! Ora voga leggera, recluta!`,
  sprintSoon: (s: Segment) => `Sprint tra 5 secondi! Preparati! ${s.watt} watt, cadenza ${s.spm}!`,
  sprintDone: () => 'Sprint riuscito! Niente male, recluta!',
  sprintMiss: () => 'Quello non era uno sprint, era una passeggiata! Al prossimo voglio vedere di più!',
  finish: () => 'Fatto! Buon lavoro, recluta! Rompete le righe!',
  aborted: () => 'Ti arrendi? Me lo ricorderò!',
  pLow: (s: Segment) => [`Più pressione! ${s.watt} watt! Non siamo a prendere il tè!`, `Gambe! Spingi via quell’acqua! ${s.watt} watt!`, `Tutto qui? Voglio vedere ${s.watt} watt!`],
  sLow: (s: Segment) => [`Più veloce! Cadenza ${s.spm}! Forza, forza!`, `Ritmo! Cadenza ${s.spm}! Non addormentarti!`],
  sHigh: (s: Segment) => [`Non avere fretta! Cadenza ${s.spm}! Forza, non agitazione!`, `Più piano in avanti! Cadenza ${s.spm}! Nessuno ti insegue!`],
  pHigh: (s: Segment) => [`Calma, tigre! Bastano ${s.watt} watt. Tienili per lo sprint!`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['Pulito! Così voglio vedere!', 'Esatto! Continua proprio così!', 'Questa sì che è una passata! Avanti così!'],
  test: () => 'Sprint tra 5 secondi! Preparati! Più pressione! Non siamo a prendere il tè!',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Con calma, niente stress. Cadenza circa ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Comincia piano. È ancora il riscaldamento.' : 'Voga leggera, non spingere più.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Tranquillo', text: 'Rilassato, ritmo calmo, qualche breve progressione' },
  mod: { name: 'Moderato', text: 'Ritmo costante con sprint regolari di 30 s' },
  hard: { name: 'Intenso', text: 'Intervalli sopra la tua potenza di base e sprint duri' },
};

const metroModes: Record<MetroMode, string> = { off: 'Spento', click: 'Clic', stroke: '«Tira!»', andStroke: '«E… tira!»' };

const it: Messages = {
  app: {
    subtitle: 'Allenamento con barca coach, sprint e analisi della curva di forza per il tuo WP1000',
    description: 'Il canottaggio indoor come gioco: barca coach, sprint e analisi della curva di forza per il vogatore ad acqua smart',
    language: 'Lingua',
  },
  conn: {
    idle: 'non connesso',
    searching: 'ricerca…',
    connecting: 'connessione…',
    connected: (name: string) => `connesso a ${name}`,
    device: 'vogatore',
    failed: 'connessione non riuscita – riprova',
    lost: 'connessione persa – riconnessione…',
    sim: 'simulazione attiva',
    noBluetooth: 'Questo browser non supporta Web Bluetooth. Usa Chrome (in Brave attiva brave://flags/#brave-web-bluetooth-api).',
  },
  setup: {
    machine: 'Vogatore',
    connect: 'Connetti il vogatore',
    simulate: 'Prova senza dispositivo (simulazione)',
    tip: 'Suggerimento: tira una volta l’impugnatura prima, così l’ESP32 si sveglia. Chiudi la web app di ESP Rowing Monitor nelle altre schede.',
    workout: 'Allenamento',
    byTime: 'A tempo',
    byDistance: 'A distanza',
    fitnessTest: 'Test di forma',
    customValue: 'valore personalizzato',
    minutes: 'minuti',
    metres: 'metri',
    plan: 'Il tuo piano',
    legendWork: 'Sprint / lavoro',
    refLabel: 'La tua potenza di base (moderata):',
    refNote: 'watt – da qui si calcolano tutti gli obiettivi. Il test di forma la determina con più precisione.',
    best: 'Gareggia contro il mio record (se c’è)',
    voice: 'Annunci vocali',
    metronome: 'Metronomo:',
    metronomeTitle: 'Batte la cadenza obiettivo (durante l’allenamento si cambia con il tasto M)',
    coach: 'Coach:',
    voiceLabel: 'Voce:',
    speed: 'Velocità:',
    rates: { calm: 'calma', normal: 'normale', brisk: 'svelta' },
    sample: '▶ Ascolta',
    loading: '⏳ caricamento…',
    playing: '🔊 in riproduzione',
    voiceError: (detail: string) => `Errore: ${detail}`,
    audioBlocked: 'Audio bloccato – fai clic una volta sulla pagina',
    start: 'Inizia allenamento',
    fitnessHistory: 'I tuoi progressi',
    planSummary: (p) =>
      `<b>${p.label}</b> – circa ${p.total} min, la barca coach percorre ${p.coachDist}.<br>` +
      `${p.warm} di riscaldamento, ${p.main} di parte centrale` +
      (p.sprints ? ` con ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      `, ${p.cool} di defaticamento.` +
      (p.target ? ` Obiettivo principale: ${p.target.watt} W a ${p.target.spm} colpi/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Record per questo allenamento: ${p.best.time} · ${p.best.dist} – la barca viola lo ripete.` : ''),
    testIntro: (p) =>
      `<b>Test a gradini</b> – scopre la potenza massima che riesci a esprimere e poi adatta tutti i piani di allenamento.<br>` +
      `5 min di riscaldamento, poi il gradino 1 parte da <b>${p.start} W</b>. Ogni minuto si aggiungono <b>${p.inc} W</b> (sale anche la cadenza). Voga finché non riesci più a tenere il gradino – ` +
      `il test finisce da solo se resti per 15 s nettamente sotto l’obiettivo o smetti di vogare. Di solito il test dura 8–12 minuti.<br>` +
      `<span class="muted" style="font-size:14px">Fallo riposato e non subito dopo mangiato, e solo se sei in salute – fermati subito in caso di vertigini, dolore al petto o fiato corto. I gradini si basano sulla potenza di base impostata (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Test di forma', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Ultimi allenamenti', date: 'Data', workout: 'Allenamento', time: 'Tempo', distance: 'Distanza', avgW: 'W medi', technique: 'Tecnica', points: 'Punti',
    aborted: ' (interrotto)',
  },
  zones: {
    zone: 'Zona', watts: 'Watt', purpose: 'A cosa serve',
    list: [
      { name: 'Rigenerazione', use: 'molto leggero, per sciogliersi' },
      { name: 'Fondo', use: 'sedute lunghe, si riesce a parlare – la maggior parte dell’allenamento' },
      { name: 'Tempo', use: 'sostenuto, le frasi intere diventano difficili' },
      { name: 'Soglia', use: 'duro, 2–4 × 8–10 min' },
      { name: 'VO₂max', use: 'molto duro, 4–6 × 3 min' },
      { name: 'Anaerobica', use: 'sprint di 20–40 s' },
    ],
    upTo: (w: number) => `fino a ${w} W`,
    over: (w: number) => `oltre ${w} W`,
  },
  tests: { test: 'Test', map: 'Potenza massima', ftp: 'Soglia (stimata)', change: 'Variazione' },
  training: {
    distLeft: (m: number) => `ancora ${m} m`,
    timeLeft: (t: string) => `ancora ${t}`,
    next: (label: string, w: number) => ` · poi: ${label} (${w} W)`,
    nextFinish: ' · poi: arrivo!',
    zone: { ok: 'in obiettivo', warm: 'riscaldamento leggero', cool: 'defaticamento leggero', ready: 'pronto', pLow: 'più pressione', sLow: 'alza la cadenza', sHigh: 'più calma, scorri di più', pHigh: 'un po’ più leggero' },
    target: 'Obiettivo',
    guide: 'Riferimento',
    approx: 'circa ',
    points: 'punti',
    streak: (n: number) => ` · serie ${n}`,
    paused: 'Pausa',
    pausedHint: 'Riprendi a vogare per continuare l’allenamento',
    waitTitle: 'Vai –',
    waitHint: 'la prima passata avvia l’allenamento',
    simulation: 'Simulazione:',
    easier: '− più leggero',
    harder: '+ più forte',
    simLevel: (pct: number) => `${pct} % dell’obiettivo`,
    forceTitle: 'Curva di forza – ultima passata',
    technique: ' / 100 tecnica',
    lastStroke: 'La tua ultima passata',
    targetCurve: 'Curva obiettivo',
    prevStrokes: '3 passate precedenti',
    pacerTitle: 'Guida del ritmo: la figura voga alla cadenza obiettivo (tasto T per mostrare/nascondere)',
    time: 'Tempo', remaining: 'Mancano', distance: 'Distanza', power: 'Potenza', pace: '/500 m', rate: 'Cadenza', strokes: 'Colpi', kcal: 'kcal',
    end: 'Termina allenamento',
    endConfirm: 'Terminare l’allenamento adesso?',
  },
  game: {
    sprintSoon: 'Sprint tra 5 secondi!',
    hold: (w: number) => `Tieni duro! ${w} W`,
    sprintDone: 'Sprint riuscito! +50',
    sprintMissed: 'Sprint finito – la prossima volta più pressione!',
    segment: (label: string, w: number, spm: number) => `${label}: ${w} W · ${spm} colpi/min`,
    connectionLost: 'Connessione al vogatore persa – riconnessione…',
    metronome: (mode: string) => `Metronomo: ${mode}`,
    tipInitial: 'La curva appare dopo ogni passata.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Curva pulita</span> – gambe, schiena e braccia lavorano bene insieme. Continua proprio così!',
    tipOff: 'Nessun errore grave, ma la forma si discosta ancora dall’obiettivo – confronta la tua curva con la curva obiettivo tratteggiata.',
    focus: (n: number, short: string) => `Focus tecnico (${n} delle ultime 10 passate): ${short}`,
  },
  result: {
    done: 'Fatto!',
    ended: 'Allenamento terminato',
    testTitle: (w: number) => `Test di forma: ${w} W`,
    testAborted: 'Test interrotto (troppo presto – valutabile solo dal gradino 2)',
    yourResult: 'Il tuo risultato',
    map: 'Potenza massima (MAP)',
    ftp: 'Soglia (stimata)',
    steps: 'Gradini completati',
    peak: 'Picco (1 passata)',
    maxRate: 'Cadenza max.',
    sinceLast: 'Dall’ultimo test',
    firstTest: 'primo test',
    explain: '<b>Potenza massima</b> = il gradino più alto che hai tenuto (in proporzione per il minuto iniziato). La <b>soglia</b> (≈ 75 %) è la potenza ' +
      'che potresti mantenere per circa un’ora. Da qui derivano le tue zone di allenamento:',
    note: 'La forma si misura meglio rispetto a te stesso: ripeti il test ogni 4–6 settimane nelle stesse condizioni. I watt del WP1000 sono stimati dalla ' +
      'calibrazione e non direttamente confrontabili con un Concept2 o altri attrezzi – ma le variazioni da un test all’altro sono significative.',
    cards: { time: 'Tempo', distance: 'Distanza', avgPower: 'Potenza media', avgPace: '/500 m medio', avgRate: 'Cadenza media', strokes: 'Colpi', kcal: 'kcal', points: 'Punti', inZone: 'In obiettivo', avgTechnique: 'Tecnica media' },
    bestStroke: 'La tua passata migliore (tecnica)',
    segments: 'Tratti',
    segment: 'Tratto', target: 'Obiettivo', actual: 'Reale (media)', inZone: 'in obiettivo',
    back: 'Torna alla scelta',
    tipBest: (score: number) => `Passata migliore: ${score} / 100. `,
    tipTop: (text: string) => `Tema più frequente: ${text}`,
    tipNone: 'Nessun errore tecnico ricorrente – ottimo!',
    tipNoCurves: 'Nessuna curva di forza ricevuta.',
    refFromTest: (ref: number, cur: number) => `Imposta i piani su questo risultato: potenza di base ${ref} W (prima ${cur} W)`,
    refFromTestSaved: 'Salvato ✓ – tutti i piani ora usano i valori del tuo test',
    refAdjust: (sug: number, cur: number) => `Imposta la potenza di base a ${sug} W (prima ${cur} W)`,
    refSaved: 'Salvato ✓',
  },
  chart: {
    regions: { legs: 'Gambe', back: 'Schiena', arms: 'Braccia' },
    noStroke: 'Ancora nessuna passata – la curva appare dopo ogni passata',
    target: 'Obiettivo',
    peak: (n: number, pct: number) => `Picco ${n} N al ${pct} %`,
    hoverTarget: (n: number) => ` · obiettivo ${n} N`,
  },
  pacer: {
    paused: 'Pausa',
    ready: 'Pronto – la prima passata dà il via',
    catch: 'TIRA!',
    forward: 'avanti…',
    drive: 'Passata',
    recovery: 'ripresa calma',
    rate: 'Cadenza',
    you: 'Tu',
  },
  scene: { best: 'Record', coach: 'Coach', you: 'Tu', zoomed: (m: number) => `Vista: ${m} m (rimpicciolita)` },
  metro: { modes: metroModes, stroke: 'Tira.', strokeDrill: 'Tira!', and: 'e' },
  voices: {
    online: 'Voci naturali (online, consigliate)',
    local: 'Voci offline (Piper)',
    browser: 'Voci del browser',
    fallback: 'Voce predefinita',
    male: 'maschile',
    female: 'femminile',
    traits: { natural: 'molto naturale', clear: 'chiara', young: 'giovane', deep: 'profonda e forte', brisk: 'decisa', calm: 'calma' },
    drill: 'Istruttore militare',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Barca del coach:',
    title: 'Quanto la barca del coach ti sfida. Pacemaker voga esattamente secondo il piano, come prima.',
    /** aggressiveness 0–3 */
    levels: ['Pacemaker', 'Tranquillo', 'Competitivo', 'Duro (con attacchi)'],
    overtaken: (n: number) => `Sorpasso! +${n} punti`,
    /** spoken lines per coach style */
    friendly: { overtake: ['Sorpasso! Bene, ora tienimi dietro di te.', 'Mi hai superato! Mantieni il vantaggio!'], attack: ['Adesso accelero – vieni con me se puoi!', 'Attenzione, attacco. Resta agganciato!'], passed: ['Ti ho superato. Riprendimi!', 'Sono davanti – lotta!'] } satisfies OpponentLines,
    drill: { overtake: ['Sorpasso! Non provare a farmi ripassare!', 'Mi hai superato! Non mollare!'], attack: ['Sto venendo a prenderti!', 'Attacco! Tieni duro!'], passed: ['Troppo lento! Ti ho superato!', 'Vedi la mia poppa? Vieni a prenderla!'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Coach gentile', drill: 'Istruttore militare' },
  heartRate: {
    title: 'Frequenza cardiaca',
    connect: 'Collega fascia cardio',
    /** connection status when the strap has no name */
    device: 'fascia cardio',
    tip: 'Facoltativo: qualsiasi fascia cardio Bluetooth con il segnale standard di frequenza cardiaca (ad es. Polar H10, Garmin HRM). L’allenamento funziona anche senza.',
    maxHr: 'Frequenza cardiaca max',
    birthYear: 'Anno di nascita',
    maxEstimated: (n: number) => `Massimo stimato: ${n} bpm (208 − 0,7 × età)`,
    maxSet: (n: number) => `Zone basate su ${n} bpm`,
    noMax: 'Inserisci l’anno di nascita o la frequenza cardiaca massima per vedere le zone.',
    bpm: 'bpm',
    avg: 'FC media',
    max: 'FC più alta',
    history: 'FC media / max',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Molto facile', 'Facile', 'Moderata', 'Intensa', 'Massima'],
    lost: 'Fascia cardio scollegata – riconnessione …',
  },
  coach,
};

export default it;
