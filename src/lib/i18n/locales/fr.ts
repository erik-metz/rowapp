/** French. */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: 'Échauffement', base: 'Endurance', build: 'Accélération', sprint: 'Sprint', work: 'Effort', rest: 'Récupération', cool: 'Retour au calme', step: 'Palier',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'mettre la pression plus tôt', text: '<b>Départ hésitant :</b> La force arrive tard. Ne tire pas plus fort : applique la même force plus tôt. Saisis la poignée et pousse tout de suite sur les jambes, sans prendre d’élan.',
    say: ['Pas plus fort, juste plus tôt. Pousse sur les jambes dès l’attaque.', 'Même force, mais dès le début du coup.'] },
  latePeak: { short: 'les jambes plus tôt', text: '<b>Pic de force tardif :</b> Pousse plus tôt et plus explosivement sur les jambes, au lieu de commencer par tirer avec le dos.',
    say: ['Pousse plus tôt sur les jambes. Le coup commence par les jambes, pas par le dos.', 'Plus de jambes au début. Garde les bras tendus.'] },
  earlyDrop: { short: 'garder la pression après les jambes', text: '<b>La force chute après les jambes :</b> Ouvre le buste plus tôt et garde la pression jusqu’à ce que les bras prennent le relais.',
    say: ['Après les jambes, ouvre le buste et garde la pression.', 'Ne relâche pas quand les jambes sont tendues. Bascule en arrière et continue de tirer.'] },
  dip: { short: 'transition fluide jambes → dos', text: '<b>Creux au milieu :</b> Le passage des jambes au buste n’est pas fluide. Ouvre le buste pendant que les jambes poussent encore.',
    say: ['Transition fluide. Ouvre le buste pendant que les jambes poussent encore.', 'Pas de pause entre jambes et buste. Un seul mouvement.'] },
  abruptEnd: { short: 'finir avec les bras', text: '<b>La force s’arrête net :</b> Ramène activement les bras jusqu’au corps au lieu de couper le coup.',
    say: ['À la fin, ramène les bras jusqu’au ventre.', 'Termine complètement le coup. Les mains jusqu’au corps.'] },
  jagged: { short: 'pression régulière', text: '<b>Courbe irrégulière :</b> Monte la pression de façon régulière et contrôlée, sans à-coups.',
    say: ['Tire de façon régulière, sans à-coups.'] },
  rushed: { short: 'revenir plus calmement', text: '<b>Retour trop rapide :</b> Le retour doit durer environ deux fois plus longtemps que la propulsion. D’abord les mains, puis le buste, puis plie les jambes.',
    say: ['Reviens plus calmement. D’abord les mains, puis le buste, puis les jambes.', 'Plus de temps au retour. Dégage d’abord les mains, puis avance lentement.'] },
  armsEarly: { short: 'garder les bras tendus', text: '<b>Les bras tirent trop tôt :</b> Au début, presque aucune force n’arrive. Garde les bras tendus jusqu’à ce que les jambes soient presque tendues.',
    say: ['Bras tendus jusqu’à ce que les jambes soient tendues. Seulement ensuite, tire avec les bras.'] },
};

const friendly: Phrases = {
  ready: () => 'Entraînement prêt. Le premier coup lance le chrono.',
  go: (s: Segment) => `C’est parti. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Échauffement. Tout en douceur, cadence ${s.spm}, environ ${s.watt} watts.` : s.kind === 'step' ? (s.n === 1 ? `Le test commence. Palier 1. ${s.watt} watts. Chaque minute, ça monte un peu.` : `Palier ${s.n}. ${s.watt} watts.`)
    : `${segName[s.kind]}. Cadence ${s.spm}. Puissance ${s.watt} watts.`,
  testLow: (s: Segment) => [`Tiens bon ! ${s.watt} watts. N’abandonne pas encore.`, `Accroche-toi ! Pousse fort sur les jambes. ${s.watt} watts.`],
  testEnd: (w: number) => `Test terminé. Ta puissance maximale : ${w} watts. Maintenant, rame tranquillement quelques minutes.`,
  sprintSoon: (s: Segment) => `Sprint dans 5 secondes. Cadence ${s.spm}. Puissance ${s.watt} watts.`,
  sprintDone: () => 'Sprint réussi. Bien joué.',
  sprintMiss: () => 'Sprint terminé. La prochaine fois, un peu plus de pression.',
  finish: () => 'Bravo ! Super entraînement.',
  aborted: () => 'Entraînement terminé.',
  pLow: (s: Segment) => [`Plus de pression. Objectif ${s.watt} watts.`, `Pousse plus fort sur les jambes. ${s.watt} watts.`],
  sLow: (s: Segment) => [`Monte la cadence à ${s.spm}.`, `Reviens un peu plus vite. Cadence ${s.spm}.`],
  sHigh: (s: Segment) => [`Calme. Cadence ${s.spm}. Laisse glisser plus longtemps.`, `Moins de coups, mais plus forts. Cadence ${s.spm}.`],
  pHigh: (s: Segment) => [`Relâche un peu. ${s.watt} watts suffisent.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Coup très propre. Continue comme ça.', 'Belle courbe. Exactement comme ça.', 'Beau rythme. Garde-le.'],
  test: () => 'Sprint dans 5 secondes. Cadence 27. Puissance 81 watts. Pousse plus tôt sur les jambes.',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Pas plus fort, plus tôt ! Les jambes à l’attaque, tout de suite !', 'Même force, mais tout de suite ! Pas d’élan !'],
  latePeak: ['Les jambes plus tôt ! Le coup commence par les jambes, pas par le dos !', 'Les jambes d’abord ! Combien de fois faut-il le répéter ?'],
  earlyDrop: ['Ne mollis pas après les jambes ! Buste en arrière et tire !', 'Garde la pression ! Jusqu’au bout, pas à moitié !'],
  dip: ['Un coup, un mouvement ! Pas de pause entre jambes et buste !', 'Fluide ! Ouvre le buste pendant que les jambes poussent !'],
  abruptEnd: ['Tire jusqu’au ventre ! Ici, on ne fait rien à moitié !', 'Les bras jusqu’au bout ! Complètement ! Jusqu’au corps !'],
  jagged: ['Tire régulièrement ! Pas d’à-coups comme un débutant !'],
  rushed: ['Ne te précipite pas au retour ! Mains, buste, puis jambes ! Dans cet ordre !', 'Calme au retour ! La force, c’est dans la propulsion, pas au retour !'],
  armsEarly: ['Bras tendus ! D’abord les jambes, ensuite les bras ! Classes de base !'],
};

const drill: Phrases = {
  ready: () => 'Garde à vous ! Sur les sièges ! Le premier coup lance le chrono. On commence en douceur.',
  go: (s: Segment) => s.kind === 'warm' ? 'En avant, marche ! On rame tranquille, on chauffe les muscles.' : `Allez, allez, allez ! ${segName[s.name]} ! En avant, marche !`,
  seg: (s: Segment) => ({
    warm: `Échauffement. Cadence ${s.spm}, environ ${s.watt} watts. Tout en douceur, pas encore à fond.`,
    base: `Endurance ! Cadence ${s.spm} ! ${s.watt} watts ! Pas d’excuses !`,
    work: `Effort ! Cadence ${s.spm} ! ${s.watt} watts ! Maintenant, on travaille !`,
    sprint: `Sprint ! Cadence ${s.spm} ! ${s.watt} watts ! Donne tout ce que tu as !`,
    rest: `Récupération ! Cadence ${s.spm}. Respire, mais ne t’endors pas !`,
    cool: `Retour au calme. Cadence ${s.spm}. Rame tranquillement. Tu l’as bien mérité.`,
    step: s.n === 1 ? `Le test commence ! Palier 1 ! ${s.watt} watts ! Chaque minute, on en rajoute !` : `Palier ${s.n} ! ${s.watt} watts ! Continue !`,
  })[s.kind],
  testLow: (s: Segment) => [`Tiens bon ! ${s.watt} watts ! Tu n’abandonnes pas maintenant !`, `Serre les dents ! ${s.watt} watts ! La douleur, c’est la faiblesse qui quitte le corps !`],
  testEnd: (w: number) => `Test terminé ! ${w} watts de puissance maximale ! Maintenant, rame tranquillement, soldat !`,
  sprintSoon: (s: Segment) => `Sprint dans 5 secondes ! Prépare-toi ! ${s.watt} watts, cadence ${s.spm} !`,
  sprintDone: () => 'Sprint réussi ! Pas mal, soldat !',
  sprintMiss: () => 'Ce n’était pas un sprint, c’était une promenade ! Au prochain, je veux en voir plus !',
  finish: () => 'Terminé ! Bon travail, soldat ! Rompez !',
  aborted: () => 'Tu abandonnes ? Je m’en souviendrai !',
  pLow: (s: Segment) => [`Plus de pression ! ${s.watt} watts ! On n’est pas au salon de thé !`, `Les jambes ! Repousse cette eau ! ${s.watt} watts !`, `C’est tout ? Je veux voir ${s.watt} watts !`],
  sLow: (s: Segment) => [`Plus vite ! Cadence ${s.spm} ! Allez, allez !`, `Du rythme ! Cadence ${s.spm} ! Ne t’endors pas !`],
  sHigh: (s: Segment) => [`Ne te précipite pas ! Cadence ${s.spm} ! De la force, pas de la panique !`, `Plus lentement au retour ! Cadence ${s.spm} ! Personne ne te poursuit !`],
  pHigh: (s: Segment) => [`Doucement, champion ! ${s.watt} watts suffisent. Garde ça pour le sprint !`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['Propre ! C’est ce que je veux voir !', 'Parfait ! Continue exactement comme ça !', 'Ça, c’est un coup ! Continue !'],
  test: () => 'Sprint dans 5 secondes ! Prépare-toi ! Plus de pression ! On n’est pas au salon de thé !',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Tout doux, pas de stress. Cadence d’environ ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Commence doucement. C’est encore l’échauffement.' : 'Rame tranquillement, ne pousse plus.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Tranquille', text: 'Détendu, rythme calme, quelques courtes accélérations' },
  mod: { name: 'Modéré', text: 'Endurance régulière avec des sprints de 30 s' },
  hard: { name: 'Intense', text: 'Intervalles au-dessus de ta puissance d’endurance et sprints durs' },
};

const metroModes: Record<MetroMode, string> = { off: 'Désactivé', click: 'Clic', stroke: '« Tire ! »', andStroke: '« Et… tire ! »' };

const fr: Messages = {
  app: {
    subtitle: 'Entraînement avec bateau coach, sprints et analyse de la courbe de force pour ton WP1000',
    description: 'L’entraînement d’aviron en jeu : bateau coach, sprints et analyse de la courbe de force pour le rameur à eau connecté',
    language: 'Langue',
  },
  conn: {
    idle: 'non connecté',
    searching: 'recherche…',
    connecting: 'connexion…',
    connected: (name: string) => `connecté à ${name}`,
    device: 'rameur',
    failed: 'échec de la connexion – réessaie',
    lost: 'connexion perdue – reconnexion…',
    sim: 'simulation active',
    noBluetooth: 'Ce navigateur ne prend pas en charge Web Bluetooth. Utilise Chrome (dans Brave, active brave://flags/#brave-web-bluetooth-api).',
  },
  setup: {
    machine: 'Rameur',
    connect: 'Connecter le rameur',
    simulate: 'Essayer sans appareil (simulation)',
    tip: 'Astuce : tire une fois sur la poignée avant, pour réveiller l’ESP32. Ferme la web app ESP Rowing Monitor dans les autres onglets.',
    workout: 'Entraînement',
    byTime: 'Par durée',
    byDistance: 'Par distance',
    fitnessTest: 'Test de forme',
    customValue: 'valeur personnalisée',
    minutes: 'minutes',
    metres: 'mètres',
    plan: 'Ton plan',
    legendWork: 'Sprint / effort',
    refLabel: 'Ta puissance d’endurance (modérée) :',
    refNote: 'watts – tous les objectifs en découlent. Le test de forme la détermine le plus précisément.',
    best: 'Ramer contre mon record (s’il existe)',
    voice: 'Annonces vocales',
    metronome: 'Métronome :',
    metronomeTitle: 'Bat la cadence cible (touche M pendant l’entraînement pour changer)',
    coach: 'Coach :',
    voiceLabel: 'Voix :',
    speed: 'Débit :',
    rates: { calm: 'calme', normal: 'normal', brisk: 'rapide' },
    sample: '▶ Écouter',
    loading: '⏳ chargement…',
    playing: '🔊 lecture',
    voiceError: (detail: string) => `Erreur : ${detail}`,
    audioBlocked: 'Son bloqué – clique une fois sur la page',
    start: 'Démarrer l’entraînement',
    fitnessHistory: 'Ton évolution',
    planSummary: (p) =>
      `<b>${p.label}</b> – environ ${p.total} min, le bateau coach parcourt ${p.coachDist}.<br>` +
      `${p.warm} d’échauffement, ${p.main} de partie principale` +
      (p.sprints ? ` avec ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      `, ${p.cool} de retour au calme.` +
      (p.target ? ` Objectif principal : ${p.target.watt} W à ${p.target.spm} coups/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Record sur cet entraînement : ${p.best.time} · ${p.best.dist} – le bateau violet le refait.` : ''),
    testIntro: (p) =>
      `<b>Test par paliers</b> – détermine ta puissance maximale, puis ajuste tous les plans d’entraînement.<br>` +
      `5 min d’échauffement, puis le palier 1 commence à <b>${p.start} W</b>. Chaque minute ajoute <b>${p.inc} W</b> (la cadence monte aussi). Rame jusqu’à ne plus pouvoir tenir le palier – ` +
      `le test s’arrête tout seul si tu restes nettement sous l’objectif pendant 15 s ou si tu arrêtes de ramer. Un test dure en général 8 à 12 minutes.<br>` +
      `<span class="muted" style="font-size:14px">À faire reposé, pas juste après un repas, et seulement en bonne santé – arrête immédiatement en cas de vertige, de douleur thoracique ou d’essoufflement. Les paliers dépendent de ta puissance d’endurance réglée (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Test de forme', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Derniers entraînements', date: 'Date', workout: 'Entraînement', time: 'Durée', distance: 'Distance', avgW: 'W moy.', technique: 'Technique', points: 'Points',
    aborted: ' (interrompu)',
  },
  zones: {
    zone: 'Zone', watts: 'Watts', purpose: 'Pour quoi',
    list: [
      { name: 'Récupération', use: 'très facile, pour se relâcher' },
      { name: 'Endurance fondamentale', use: 'longues séances, on peut parler – l’essentiel de l’entraînement' },
      { name: 'Tempo', use: 'soutenu, les phrases complètes deviennent difficiles' },
      { name: 'Seuil', use: 'dur, 2–4 × 8–10 min' },
      { name: 'VO₂max', use: 'très dur, 4–6 × 3 min' },
      { name: 'Anaérobie', use: 'sprints de 20–40 s' },
    ],
    upTo: (w: number) => `jusqu’à ${w} W`,
    over: (w: number) => `plus de ${w} W`,
  },
  tests: { test: 'Test', map: 'Puissance maximale', ftp: 'Seuil (estimé)', change: 'Évolution' },
  training: {
    distLeft: (m: number) => `encore ${m} m`,
    timeLeft: (t: string) => `encore ${t}`,
    next: (label: string, w: number) => ` · ensuite : ${label} (${w} W)`,
    nextFinish: ' · ensuite : arrivée !',
    zone: { ok: 'dans la cible', warm: 'échauffement tranquille', cool: 'retour au calme', ready: 'prêt', pLow: 'plus de pression', sLow: 'monte la cadence', sHigh: 'plus calme, glisse plus', pHigh: 'relâche un peu' },
    target: 'Objectif',
    guide: 'Repère',
    approx: 'env. ',
    points: 'points',
    streak: (n: number) => ` · série ${n}`,
    paused: 'Pause',
    pausedHint: 'Reprends la rame pour continuer l’entraînement',
    waitTitle: 'C’est à toi –',
    waitHint: 'le premier coup lance l’entraînement',
    simulation: 'Simulation :',
    easier: '− plus facile',
    harder: '+ plus fort',
    simLevel: (pct: number) => `${pct} % de l’objectif`,
    forceTitle: 'Courbe de force – dernier coup',
    technique: ' / 100 technique',
    lastStroke: 'Ton dernier coup',
    targetCurve: 'Courbe cible',
    prevStrokes: '3 coups précédents',
    pacerTitle: 'Métronome visuel : la figure rame à la cadence cible (touche T pour afficher/masquer)',
    time: 'Durée', remaining: 'Reste', distance: 'Distance', power: 'Puissance', pace: '/500 m', rate: 'Cadence', strokes: 'Coups', kcal: 'kcal',
    end: 'Arrêter l’entraînement',
    endConfirm: 'Arrêter l’entraînement maintenant ?',
  },
  game: {
    sprintSoon: 'Sprint dans 5 secondes !',
    hold: (w: number) => `Tiens bon ! ${w} W`,
    sprintDone: 'Sprint réussi ! +50',
    sprintMissed: 'Sprint terminé – plus de pression la prochaine fois !',
    segment: (label: string, w: number, spm: number) => `${label} : ${w} W · ${spm} coups/min`,
    connectionLost: 'Connexion au rameur perdue – reconnexion…',
    metronome: (mode: string) => `Métronome : ${mode}`,
    tipInitial: 'La courbe apparaît après chaque coup.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Courbe propre</span> – jambes, dos et bras travaillent bien ensemble. Continue exactement comme ça !',
    tipOff: 'Pas de grosse erreur, mais la forme s’écarte encore de la cible – compare ta courbe avec la courbe cible en pointillés.',
    focus: (n: number, short: string) => `Point technique (${n} des 10 derniers coups) : ${short}`,
  },
  result: {
    done: 'Bravo !',
    ended: 'Entraînement terminé',
    testTitle: (w: number) => `Test de forme : ${w} W`,
    testAborted: 'Test interrompu (trop tôt – évaluable seulement à partir du palier 2)',
    yourResult: 'Ton résultat',
    map: 'Puissance maximale (PMA)',
    ftp: 'Seuil (estimé)',
    steps: 'Paliers réussis',
    peak: 'Pic (1 coup)',
    maxRate: 'Cadence max.',
    sinceLast: 'Depuis le dernier test',
    firstTest: 'premier test',
    explain: '<b>Puissance maximale</b> = le palier le plus élevé que tu as tenu (au prorata pour la minute entamée). Le <b>seuil</b> (≈ 75 %) est la puissance ' +
      'que tu pourrais tenir environ une heure. Tes zones d’entraînement en découlent :',
    note: 'Ta forme se mesure le mieux par rapport à toi-même : refais le test toutes les 4 à 6 semaines dans les mêmes conditions. Les watts du WP1000 sont estimés à partir de la ' +
      'calibration et pas directement comparables à un Concept2 ou à d’autres appareils – mais l’évolution d’un test à l’autre est parlante.',
    cards: { time: 'Durée', distance: 'Distance', avgPower: 'Puissance moy.', avgPace: '/500 m moy.', avgRate: 'Cadence moy.', strokes: 'Coups', kcal: 'kcal', points: 'Points', inZone: 'Dans la cible', avgTechnique: 'Technique moy.' },
    bestStroke: 'Ton meilleur coup (technique)',
    segments: 'Segments',
    segment: 'Segment', target: 'Objectif', actual: 'Réel (moy.)', inZone: 'dans la cible',
    back: 'Retour à la sélection',
    tipBest: (score: number) => `Meilleur coup : ${score} / 100. `,
    tipTop: (text: string) => `Point le plus fréquent : ${text}`,
    tipNone: 'Aucune erreur technique récurrente – excellent !',
    tipNoCurves: 'Aucune courbe de force reçue.',
    refFromTest: (ref: number, cur: number) => `Régler les plans sur ce résultat : puissance d’endurance ${ref} W (avant ${cur} W)`,
    refFromTestSaved: 'Enregistré ✓ – tous les plans utilisent maintenant tes valeurs de test',
    refAdjust: (sug: number, cur: number) => `Régler la puissance d’endurance à ${sug} W (avant ${cur} W)`,
    refSaved: 'Enregistré ✓',
  },
  chart: {
    regions: { legs: 'Jambes', back: 'Dos', arms: 'Bras' },
    noStroke: 'Pas encore de coup – la courbe apparaît après chaque coup',
    target: 'Cible',
    peak: (n: number, pct: number) => `Pic ${n} N à ${pct} %`,
    hoverTarget: (n: number) => ` · cible ${n} N`,
  },
  pacer: {
    paused: 'Pause',
    ready: 'Prêt – le premier coup démarre',
    catch: 'TIRE !',
    forward: 'retour…',
    drive: 'Propulsion',
    recovery: 'retour calme',
    rate: 'Cadence',
    you: 'Toi',
  },
  scene: { best: 'Record', coach: 'Coach', you: 'Toi', zoomed: (m: number) => `Vue : ${m} m (dézoomée)` },
  metro: { modes: metroModes, stroke: 'Tire.', strokeDrill: 'Tire !', and: 'et' },
  voices: {
    online: 'Voix naturelles (en ligne, recommandées)',
    local: 'Voix hors ligne (Piper)',
    browser: 'Voix du navigateur',
    fallback: 'Voix par défaut',
    male: 'masculine',
    female: 'féminine',
    traits: { natural: 'très naturelle', clear: 'claire', young: 'jeune', deep: 'grave et forte', brisk: 'énergique', calm: 'calme' },
    drill: 'Instructeur militaire',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Bateau du coach :',
    title: 'À quel point le bateau du coach te met la pression. Meneur d\'allure suit exactement le plan, comme avant.',
    /** aggressiveness 0–3 */
    levels: ['Meneur d\'allure', 'Détendu', 'Compétitif', 'Dur (avec attaques)'],
    overtaken: (n: number) => `Dépassé ! +${n} points`,
    /** spoken lines per coach style */
    friendly: { overtake: ['Dépassé ! Super, maintenant garde-moi derrière toi.', 'Tu m\'as dépassé ! Garde ton avance !'], attack: ['J\'accélère – suis-moi si tu peux !', 'Attention, j\'attaque. Accroche-toi !'], passed: ['Je t\'ai dépassé. Reviens sur moi !', 'Je suis devant – bats-toi !'] } satisfies OpponentLines,
    drill: { overtake: ['Dépassé ! Ne me laisse surtout pas revenir !', 'Tu m\'as passé ! Ne lâche rien !'], attack: ['J\'arrive pour toi !', 'Attaque ! Tiens bon !'], passed: ['Trop lent ! Je t\'ai passé !', 'Tu vois ma poupe ? Viens la chercher !'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Coach bienveillant', drill: 'Instructeur militaire' },
  heartRate: {
    title: 'Fréquence cardiaque',
    connect: 'Connecter la ceinture cardio',
    /** connection status when the strap has no name */
    device: 'ceinture cardio',
    tip: 'Facultatif : toute ceinture cardio Bluetooth avec le signal standard de fréquence cardiaque (p. ex. Polar H10, Garmin HRM). L’entraînement fonctionne aussi sans.',
    maxHr: 'Fréquence cardiaque max.',
    birthYear: 'Année de naissance',
    maxEstimated: (n: number) => `Maximum estimé : ${n} bpm (208 − 0,7 × âge)`,
    maxSet: (n: number) => `Zones basées sur ${n} bpm`,
    noMax: 'Indique ton année de naissance ou ta fréquence cardiaque max. pour voir les zones.',
    bpm: 'bpm',
    avg: 'FC moyenne',
    max: 'FC la plus haute',
    history: 'FC moy. / max',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Très facile', 'Facile', 'Modérée', 'Difficile', 'Maximale'],
    lost: 'Ceinture cardio déconnectée – reconnexion …',
  },
  coach,
};

export default fr;
