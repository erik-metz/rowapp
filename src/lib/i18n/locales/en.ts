/** English. This file defines the shape of every locale (`Messages`); the other locales must match it exactly. */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';

const segName: Record<SegName, string> = {
  warm: 'Warm-up', base: 'Steady', build: 'Build-up', sprint: 'Sprint', work: 'Work', rest: 'Recovery', cool: 'Cool-down', step: 'Step',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'apply pressure earlier', text: '<b>Hesitant start:</b> The force comes late. Don\'t pull harder – apply the same force earlier: take the catch and drive the legs right away, don\'t ease into it.',
    say: ['Not harder, just earlier. Drive the legs right at the catch.', 'Same power, but put it on right at the start of the stroke.'] },
  latePeak: { short: 'earlier with the legs', text: '<b>Late force peak:</b> Drive earlier and more explosively with the legs instead of starting with the back.',
    say: ['Drive earlier with the legs. The stroke starts with the legs, not the back.', 'More legs at the start. Keep the arms long.'] },
  earlyDrop: { short: 'hold the pressure after the legs', text: '<b>Force drops after the legs:</b> Open the body earlier and hold the pressure until the arms take over.',
    say: ['After the legs, swing the body back and hold the pressure.', 'Don\'t let up when the legs are flat. Lean back and keep pulling.'] },
  dip: { short: 'smooth legs → back transition', text: '<b>Dip in the middle:</b> The transition from legs to body isn\'t smooth. Open the body while the legs are still driving.',
    say: ['Smooth transition. Open the body while the legs are still pushing.', 'No pause between legs and body. One single movement.'] },
  abruptEnd: { short: 'draw the arms through', text: '<b>Force ends abruptly:</b> Actively draw the arms all the way to the body instead of cutting the stroke short.',
    say: ['At the finish, draw the arms all the way in to your stomach.', 'Finish the stroke completely. Hands to the body.'] },
  jagged: { short: 'even pressure', text: '<b>Uneven curve:</b> Build the pressure smoothly and under control, don\'t jerk.',
    say: ['Pull smoothly, don\'t yank.'] },
  rushed: { short: 'slower up the slide', text: '<b>Rushing forward:</b> The recovery should take about twice as long as the drive. Hands away first, then body over, then bend the legs.',
    say: ['Slower up the slide. Hands first, then body, then legs.', 'More time on the recovery. Hands away first, then slide forward slowly.'] },
  armsEarly: { short: 'keep the arms long', text: '<b>Arms pull too early:</b> Hardly any force arrives at the start. Keep the arms long until the legs are almost straight.',
    say: ['Keep the arms long until the legs are down. Only then pull with the arms.'] },
};

const friendly: Phrases = {
  ready: () => 'Workout ready. Your first stroke starts the clock.',
  go: (s: Segment) => `Let's go. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Warm-up. Nice and easy, stroke rate ${s.spm}, about ${s.watt} watts.` : s.kind === 'step' ? (s.n === 1 ? `The test begins. Step 1. ${s.watt} watts. It gets a little harder every minute.` : `Step ${s.n}. ${s.watt} watts.`)
    : `${segName[s.kind]}. Stroke rate ${s.spm}. Power ${s.watt} watts.`,
  testLow: (s: Segment) => [`Hold it! ${s.watt} watts. Don't give up yet.`, `Stay with it! Push hard with the legs. ${s.watt} watts.`],
  testEnd: (w: number) => `Test complete. Your maximum power: ${w} watts. Now row easy for a few minutes.`,
  sprintSoon: (s: Segment) => `Sprint in 5 seconds. Stroke rate ${s.spm}. Power ${s.watt} watts.`,
  sprintDone: () => 'Sprint done. Well rowed.',
  sprintMiss: () => 'Sprint over. A bit more pressure next time.',
  finish: () => 'Done! Great workout.',
  aborted: () => 'Workout ended.',
  pLow: (s: Segment) => [`More pressure. Target ${s.watt} watts.`, `Push harder with the legs. ${s.watt} watts.`],
  sLow: (s: Segment) => [`Bring the rate up to ${s.spm}.`, `A little quicker up the slide. Stroke rate ${s.spm}.`],
  sHigh: (s: Segment) => [`Easy now. Stroke rate ${s.spm}. Let the boat run.`, `Fewer strokes, more power. Stroke rate ${s.spm}.`],
  pHigh: (s: Segment) => [`Ease off a little. ${s.watt} watts is enough.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Very clean stroke. Keep it up.', 'Good curve. Just like that.', 'Nice rhythm. Stay with it.'],
  test: () => 'Sprint in 5 seconds. Stroke rate 27. Power 81 watts. Drive earlier with the legs.',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Not harder, earlier! Legs at the catch, now!', 'Same power, but right away! No easing in!'],
  latePeak: ['Earlier with the legs! The stroke starts with the legs, not the back!', 'Legs first! How many times do I have to tell you?'],
  earlyDrop: ['Don\'t go soft after the legs! Body back and keep pulling!', 'Hold the pressure! All the way, not halfway!'],
  dip: ['One stroke, one movement! No pause between legs and body!', 'Smooth! Open the body while the legs are still driving!'],
  abruptEnd: ['Pull through to your stomach! No half measures here!', 'Arms through! All the way! To the body!'],
  jagged: ['Pull smoothly! Don\'t yank like a beginner!'],
  rushed: ['Don\'t rush the slide! Hands, body, then legs! In that order!', 'Easy up the slide! The power goes in the drive, not on the way back!'],
  armsEarly: ['Arms long! Legs first, then arms! Basic training!'],
};

const drill: Phrases = {
  ready: () => 'Attention! On your seats! The first stroke starts the clock. We start easy.',
  go: (s: Segment) => s.kind === 'warm' ? 'Move out! Easy rowing, get those muscles warm.' : `Go, go, go! ${segName[s.name]}! Move out!`,
  seg: (s: Segment) => ({
    warm: `Warm-up. Stroke rate ${s.spm}, about ${s.watt} watts. Nice and easy, no power yet.`,
    base: `Steady state! Rate ${s.spm}! ${s.watt} watts! No excuses!`,
    work: `Work interval! Rate ${s.spm}! ${s.watt} watts! Time to earn it!`,
    sprint: `Sprint! Rate ${s.spm}! ${s.watt} watts! Give it everything you've got!`,
    rest: `Recovery! Rate ${s.spm}. Breathe, but don't slack off!`,
    cool: `Cool-down. Rate ${s.spm}. Row it out easy. You've earned it.`,
    step: s.n === 1 ? `The test begins! Step 1! ${s.watt} watts! Every minute we add more!` : `Step ${s.n}! ${s.watt} watts! Keep going!`,
  })[s.kind],
  testLow: (s: Segment) => [`Hold it! ${s.watt} watts! You do not quit now!`, `Dig in! ${s.watt} watts! Pain is weakness leaving the body!`],
  testEnd: (w: number) => `Test over! ${w} watts maximum power! Now row it out easy, recruit!`,
  sprintSoon: (s: Segment) => `Sprint in 5 seconds! Get ready! ${s.watt} watts, rate ${s.spm}!`,
  sprintDone: () => 'Sprint done! Not bad, recruit!',
  sprintMiss: () => 'That wasn\'t a sprint, that was a stroll! I want to see more next time!',
  finish: () => 'Done! Good work, recruit! Dismissed!',
  aborted: () => 'Giving up? I\'ll remember that!',
  pLow: (s: Segment) => [`More pressure! ${s.watt} watts! This is not a tea party!`, `Legs! Push that water away! ${s.watt} watts!`, `Is that all you've got? I want ${s.watt} watts!`],
  sLow: (s: Segment) => [`Faster! Rate ${s.spm}! Move it, move it!`, `Pick it up! Rate ${s.spm}! Don't fall asleep!`],
  sHigh: (s: Segment) => [`Don't rush! Rate ${s.spm}! Power, not panic!`, `Slower up the slide! Rate ${s.spm}! Nobody's chasing you!`],
  pHigh: (s: Segment) => [`Easy, tiger! ${s.watt} watts is enough. Save it for the sprint!`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['Clean! That\'s what I want to see!', 'Outstanding! Exactly like that!', 'Now that\'s a stroke! Keep it up!'],
  test: () => 'Sprint in 5 seconds! Get ready! More pressure! This is not a tea party!',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Nice and calm, no stress. Stroke rate about ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Start slowly. This is still the warm-up.' : 'Row it out easy, no more pushing.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Easy', text: 'Relaxed, calm rhythm, a few short build-ups' },
  mod: { name: 'Moderate', text: 'Even steady rowing with regular 30-second sprints' },
  hard: { name: 'Hard', text: 'Intervals above your steady power and hard sprints' },
};

const metroModes: Record<MetroMode, string> = { off: 'Off', click: 'Click', stroke: '“Drive!”', andStroke: '“And – drive!”' };

const en = {
  app: {
    subtitle: 'Workouts with a coach boat, sprints and force-curve analysis for your WP1000',
    description: 'Rowing workouts as a game – coach boat, sprints and force-curve analysis for the smart water rower',
    language: 'Language',
  },
  conn: {
    idle: 'not connected',
    searching: 'searching …',
    connecting: 'connecting …',
    connected: (name: string) => `connected to ${name}`,
    device: 'rowing machine',
    failed: 'connection failed – please try again',
    lost: 'connection lost – reconnecting …',
    sim: 'simulation active',
    noBluetooth: 'This browser has no Web Bluetooth. Please use Chrome (in Brave, enable brave://flags/#brave-web-bluetooth-api).',
  },
  setup: {
    machine: 'Rowing machine',
    connect: 'Connect rowing machine',
    simulate: 'Try without a device (simulation)',
    tip: 'Tip: pull the handle once first so the ESP32 wakes up. Close the ESP Rowing Monitor web app in other tabs.',
    workout: 'Workout',
    byTime: 'By time',
    byDistance: 'By distance',
    fitnessTest: 'Fitness test',
    customValue: 'custom value',
    minutes: 'minutes',
    metres: 'metres',
    plan: 'Your plan',
    legendWork: 'Sprint / work',
    refLabel: 'Your steady power (moderate):',
    refNote: 'watts – all targets are calculated from it. The fitness test measures it most accurately.',
    best: 'Race against my personal best (if there is one)',
    voice: 'Voice announcements',
    metronome: 'Metronome:',
    metronomeTitle: 'Beats at the target stroke rate (press M during the workout to switch)',
    coach: 'Coach:',
    voiceLabel: 'Voice:',
    speed: 'Speed:',
    rates: { calm: 'calm', normal: 'normal', brisk: 'brisk' },
    sample: '▶ Sample',
    loading: '⏳ loading …',
    playing: '🔊 playing',
    voiceError: (detail: string) => `Error: ${detail}`,
    audioBlocked: 'Sound is blocked – click once anywhere on the page',
    start: 'Start workout',
    fitnessHistory: 'Your fitness history',
    /** plan description (HTML) */
    planSummary: (p: { label: string; total: string; coachDist: string; warm: string; main: string; cool: string;
      sprints: { n: number; name: string; secs: number; watt: number; spm: number } | null;
      target: { watt: number; spm: number; pace: string } | null; best: { time: string; dist: string } | null }) =>
      `<b>${p.label}</b> – about ${p.total} min, the coach boat covers ${p.coachDist}.<br>` +
      `${p.warm} warm-up, ${p.main} main part` +
      (p.sprints ? ` with ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      `, ${p.cool} cool-down.` +
      (p.target ? ` Main target: ${p.target.watt} W at ${p.target.spm} strokes/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Personal best for this workout: ${p.best.time} · ${p.best.dist} – the purple boat replays it.` : ''),
    /** fitness test description (HTML) */
    testIntro: (p: { start: number; inc: number; ref: number }) =>
      `<b>Step test</b> – finds out how much power you can produce at most, then sets all training plans accordingly.<br>` +
      `5 min warm-up, then step 1 starts at <b>${p.start} W</b>. Every minute adds <b>${p.inc} W</b> (the stroke rate rises too). Keep rowing until you can no longer hold the step – ` +
      `the test ends automatically when you stay clearly below the target for 15 s or stop rowing. Most tests last 8–12 minutes.<br>` +
      `<span class="muted" style="font-size:14px">Do it rested and not right after a meal, and only when you are healthy – stop immediately if you feel dizzy, have chest pain or shortness of breath. The steps are based on your steady power setting (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Fitness test', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Recent workouts', date: 'Date', workout: 'Workout', time: 'Time', distance: 'Distance', avgW: 'Avg W', technique: 'Technique', points: 'Points',
    aborted: ' (stopped)',
  },
  zones: {
    zone: 'Zone', watts: 'Watts', purpose: 'Purpose',
    list: [
      { name: 'Recovery', use: 'very easy, rowing it out' },
      { name: 'Endurance', use: 'long sessions, you can still talk – most of your training' },
      { name: 'Tempo', use: 'brisk, full sentences get hard' },
      { name: 'Threshold', use: 'hard, 2–4 × 8–10 min' },
      { name: 'VO₂max', use: 'very hard, 4–6 × 3 min' },
      { name: 'Anaerobic', use: 'sprints of 20–40 s' },
    ],
    upTo: (w: number) => `up to ${w} W`,
    over: (w: number) => `over ${w} W`,
  },
  tests: { test: 'Test', map: 'Maximum power', ftp: 'Threshold (estimated)', change: 'Change' },
  training: {
    distLeft: (m: number) => `${m} m to go`,
    timeLeft: (t: string) => `${t} left`,
    next: (label: string, w: number) => ` · next: ${label} (${w} W)`,
    nextFinish: ' · next: finish!',
    zone: { ok: 'on target', warm: 'easy warm-up', cool: 'easy cool-down', ready: 'ready', pLow: 'more pressure', sLow: 'rate up', sHigh: 'calmer, longer glide', pHigh: 'ease off a bit' },
    target: 'Target',
    guide: 'Guide',
    approx: 'approx. ',
    points: 'points',
    streak: (n: number) => ` · streak ${n}`,
    paused: 'Paused',
    pausedHint: 'Keep rowing to continue the workout',
    waitTitle: 'Off you go –',
    waitHint: 'the first stroke starts the workout',
    simulation: 'Simulation:',
    easier: '− easier',
    harder: '+ harder',
    simLevel: (pct: number) => `${pct} % of target`,
    forceTitle: 'Force curve – last stroke',
    technique: ' / 100 technique',
    lastStroke: 'Your last stroke',
    targetCurve: 'Target curve',
    prevStrokes: 'Previous 3 strokes',
    pacerTitle: 'Pacer: the figure rows ahead at the target rate (press T to show/hide)',
    time: 'Time', remaining: 'To go', distance: 'Distance', power: 'Power', pace: '/500 m', rate: 'Stroke rate', strokes: 'Strokes', kcal: 'kcal',
    end: 'End workout',
    endConfirm: 'End the workout now?',
  },
  game: {
    sprintSoon: 'Sprint in 5 seconds!',
    hold: (w: number) => `Hold it! ${w} W`,
    sprintDone: 'Sprint done! +50',
    sprintMissed: 'Sprint over – more pressure next time!',
    segment: (label: string, w: number, spm: number) => `${label}: ${w} W · ${spm} strokes/min`,
    connectionLost: 'Connection to the rowing machine lost – reconnecting …',
    metronome: (mode: string) => `Metronome: ${mode}`,
    tipInitial: 'The curve appears after every stroke.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Clean curve shape</span> – legs, back and arms work well together. Keep it exactly like that!',
    tipOff: 'No major fault, but the shape still differs from the target – compare your curve with the dashed target curve.',
    focus: (n: number, short: string) => `Technique focus (${n} of the last 10 strokes): ${short}`,
  },
  result: {
    done: 'Done!',
    ended: 'Workout ended',
    testTitle: (w: number) => `Fitness test: ${w} W`,
    testAborted: 'Fitness test stopped (too early – it can be evaluated from step 2 on)',
    yourResult: 'Your result',
    map: 'Maximum power (MAP)',
    ftp: 'Threshold (estimated)',
    steps: 'Steps completed',
    peak: 'Peak (1 stroke)',
    maxRate: 'Max. stroke rate',
    sinceLast: 'Since last test',
    firstTest: 'first test',
    explain: '<b>Maximum power</b> = the highest step you held (pro rata for the minute you started). The <b>threshold</b> (≈ 75 %) is the power ' +
      'you could sustain for about an hour. Your training zones follow from it:',
    note: 'Fitness is best measured against yourself: repeat the test every 4–6 weeks under the same conditions. The WP1000 watt values are estimated from the ' +
      'calibration and not directly comparable with a Concept2 or other machines – but changes from test to test are meaningful.',
    cards: { time: 'Time', distance: 'Distance', avgPower: 'Avg power', avgPace: 'Avg /500 m', avgRate: 'Avg stroke rate', strokes: 'Strokes', kcal: 'kcal', points: 'Points', inZone: 'On target', avgTechnique: 'Avg technique' },
    bestStroke: 'Your best stroke (technique)',
    segments: 'Segments',
    segment: 'Segment', target: 'Target', actual: 'Actual (avg)', inZone: 'on target',
    back: 'Back to selection',
    tipBest: (score: number) => `Best stroke: ${score} / 100. `,
    tipTop: (text: string) => `Most frequent issue: ${text}`,
    tipNone: 'No recurring technique faults – excellent!',
    tipNoCurves: 'No force curves received.',
    refFromTest: (ref: number, cur: number) => `Set training plans to this result: steady power ${ref} W (was ${cur} W)`,
    refFromTestSaved: 'Saved ✓ – all plans now use your test values',
    refAdjust: (sug: number, cur: number) => `Adjust steady power to ${sug} W (was ${cur} W)`,
    refSaved: 'Saved ✓',
  },
  chart: {
    regions: { legs: 'Legs', back: 'Back', arms: 'Arms' },
    noStroke: 'No stroke yet – the curve appears after every stroke',
    target: 'Target',
    peak: (n: number, pct: number) => `Peak ${n} N at ${pct} %`,
    hoverTarget: (n: number) => ` · target ${n} N`,
  },
  pacer: {
    paused: 'Paused',
    ready: 'Ready – the first stroke starts',
    catch: 'DRIVE!',
    forward: 'forward …',
    drive: 'Drive',
    recovery: 'slide forward calmly',
    rate: 'Rate',
    you: 'You',
  },
  scene: { best: 'Best', coach: 'Coach', you: 'You', zoomed: (m: number) => `View: ${m} m (zoomed out)` },
  metro: {
    modes: metroModes,
    /** spoken by the metronome voice: at the catch (calm / drill) and before it */
    stroke: 'Drive.',
    strokeDrill: 'Drive!',
    and: 'and',
  },
  voices: {
    online: 'Natural voices (online, recommended)',
    local: 'Offline voices (Piper)',
    browser: 'Browser voices',
    fallback: 'Default voice',
    male: 'male',
    female: 'female',
    traits: { natural: 'very natural', clear: 'clear', young: 'young', deep: 'deep & loud', brisk: 'snappy', calm: 'calm' },
    drill: 'Drill instructor',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Coach boat:',
    title: 'How hard the coach boat races you. Pacemaker rows exactly to the plan, like before.',
    /** aggressiveness 0–3 */
    levels: ['Pacemaker', 'Easygoing', 'Competitive', 'Hard (with attacks)'],
    overtaken: (n: number) => `Overtaken! +${n} points`,
    /** spoken lines per coach style */
    friendly: { overtake: ['Overtaken! Great, now keep me behind you.', 'You\'re past me! Hold that lead!'], attack: ['I\'m picking up the pace – come with me if you can!', 'Heads up, I\'m attacking. Stay with me!'], passed: ['I\'m past you. Come and get me back!', 'I\'m in front – fight back!'] } satisfies OpponentLines,
    drill: { overtake: ['Overtaken! Now don\'t you dare let me back past!', 'You got past me! Don\'t let up!'], attack: ['I\'m coming for you!', 'Attack! Hold on!'], passed: ['Too slow! I\'m past you!', 'See my stern? Come and get it!'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Friendly coach', drill: 'Drill instructor' },
  heartRate: {
    title: 'Heart rate',
    connect: 'Connect heart-rate strap',
    /** connection status when the strap has no name */
    device: 'heart-rate strap',
    tip: 'Optional: any Bluetooth chest strap with the standard heart-rate signal (e.g. Polar H10, Garmin HRM). Training works without it.',
    maxHr: 'Max heart rate',
    birthYear: 'Birth year',
    maxEstimated: (n: number) => `Estimated maximum: ${n} bpm (208 − 0.7 × age)`,
    maxSet: (n: number) => `Zones based on ${n} bpm`,
    noMax: 'Enter your birth year or maximum heart rate to see heart-rate zones.',
    bpm: 'bpm',
    avg: 'Avg heart rate',
    max: 'Peak heart rate',
    history: 'HR avg / max',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Very easy', 'Easy', 'Moderate', 'Hard', 'Maximum'],
    lost: 'Heart-rate strap lost – reconnecting …',
  },
  coach,
};

export type Messages = typeof en;
export default en;
