/** Coach-Sätze (freundlich und Drill-Instructor). Texte unverändert aus prototype/app.js. */
import type { Segment, SegKind } from '../training/plan';

export type IssueKey = 'startSlow' | 'latePeak' | 'earlyDrop' | 'dip' | 'abruptEnd' | 'jagged' | 'rushed' | 'armsEarly';
export type CoachStyle = 'nett' | 'drill';
export interface IssueDef {
  region: 'beine' | 'ruecken' | 'arme' | 'alle';
  short: string;
  /** zum Nachlesen (HTML mit <b>) */
  text: string;
  /** kurze Coach-Ansagen (werden abwechselnd verwendet) */
  say: string[];
}
export interface Phrases {
  ready: () => string;
  go: (ph: string) => string;
  seg: (s: Segment) => string;
  testLow: (s: Segment) => string[];
  testEnd: (w: number) => string;
  sprintSoon: (s: Segment) => string;
  sprintDone: () => string;
  sprintMiss: () => string;
  finish: () => string;
  aborted: () => string;
  pLow: (s: Segment) => string[];
  sLow: (s: Segment) => string[];
  sHigh: (s: Segment) => string[];
  pHigh: (s: Segment) => string[];
  issue: (k: IssueKey) => string[];
  good: () => string[];
  test: () => string;
}

// text: zum Nachlesen, say: kurze Coach-Ansagen (werden abwechselnd verwendet)
export const ISSUES: Record<IssueKey, IssueDef> = {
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
export const GOOD_SAY = ['Sehr sauberer Zug. Weiter so.', 'Gute Kurve. Genau so.', 'Schöner Rhythmus. Bleib dran.'];

// ---------- Coach-Stil: freundlich oder Drill-Instructor
export const KIND_NAME: Record<SegKind, string> = { warm: 'Warm-up', base: 'Dauerzug', sprint: 'Sprint', work: 'Belastung', rest: 'Erholung', cool: 'Cooldown', step: 'Stufe' };
export const DRILL_ISSUES: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Nicht fester, früher! Beine sofort an der Auslage!', 'Gleiche Kraft, aber sofort! Nicht erst anrollen!'],
  latePeak: ['Früher mit den Beinen! Der Zug fängt mit den Beinen an, nicht mit dem Rücken!', 'Beine zuerst! Wie oft soll ich das noch sagen?'],
  earlyDrop: ['Nicht schlappmachen nach den Beinen! Oberkörper auf und weiterziehen!', 'Druck halten! Bis zum Ende, nicht bis zur Hälfte!'],
  dip: ['Ein Zug, eine Bewegung! Keine Pause zwischen Beinen und Oberkörper!', 'Flüssig! Oberkörper auf, solange die Beine noch drücken!'],
  abruptEnd: ['Zieh durch bis zum Bauch! Halbe Sachen gibt es hier nicht!', 'Arme durchziehen! Ganz! Bis an den Körper!'],
  jagged: ['Gleichmäßig ziehen! Nicht reißen wie ein Anfänger!'],
  rushed: ['Nicht nach vorne hetzen! Hände raus, Oberkörper, dann Beine! In der Reihenfolge!', 'Ruhig nach vorne! Die Kraft kommt im Zug, nicht beim Zurückrollen!'],
  armsEarly: ['Arme lang lassen! Erst Beine, dann Arme! Grundausbildung!'],
};
export const PHRASES: Record<CoachStyle, Phrases> = {
  nett: {
    ready: () => 'Training bereit. Der erste Zug startet die Uhr.',
    go: (ph: string) => `Los gehts. ${ph}.`,
    seg: (s: Segment) => s.kind === 'warm' ? `Warm-up. Ganz locker, Zugrate ${s.spm}, etwa ${s.watt} Watt.` : s.kind === 'step' ? (s.n === 1 ? `Der Test beginnt. Stufe 1. ${s.watt} Watt. Jede Minute wird es etwas mehr.` : `Stufe ${s.n}. ${s.watt} Watt.`)
      : `${KIND_NAME[s.kind]}. Zugrate ${s.spm}. Leistung ${s.watt} Watt.`,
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
    issue: (k: IssueKey) => ISSUES[k].say,
    good: () => GOOD_SAY,
    test: () => 'Sprint in 5 Sekunden. Zugrate 27. Leistung 81 Watt. Früher mit den Beinen drücken.',
  },
  drill: {
    ready: () => 'Achtung! Auf die Rollsitze! Der erste Zug startet die Uhr. Wir beginnen locker.',
    go: (ph: string) => ph === 'Warm-up' ? 'Abmarsch! Locker einrudern, die Muskeln warm machen.' : `Los, los, los! ${ph}! Abmarsch!`,
    seg: (s: Segment) => ({
      warm: `Warm-up. Zugrate ${s.spm}, etwa ${s.watt} Watt. Ganz locker, noch nicht powern.`,
      base: `Dauerzug! Zugrate ${s.spm}! ${s.watt} Watt! Keine Ausreden!`,
      work: `Belastung! Zugrate ${s.spm}! ${s.watt} Watt! Jetzt wird gearbeitet!`,
      sprint: `Sprint! Zugrate ${s.spm}! ${s.watt} Watt! Gib alles, was du hast!`,
      rest: `Erholung! Zugrate ${s.spm}. Durchatmen, aber nicht ausruhen!`,
      cool: `Cooldown. Zugrate ${s.spm}. Locker ausrudern. Das hast du dir verdient.`,
      step: s.n === 1 ? `Der Test beginnt! Stufe 1! ${s.watt} Watt! Jede Minute legen wir nach!` : `Stufe ${s.n}! ${s.watt} Watt! Weiter!`,
    })[s.kind] as string,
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
    issue: (k: IssueKey) => DRILL_ISSUES[k] || ISSUES[k].say,
    good: () => ['Sauber! So will ich das sehen!', 'Jawohl! Genau so weiter!', 'Das ist ein Zug! Weiter so!'],
    test: () => 'Sprint in 5 Sekunden! Mach dich bereit! Mehr Druck! Das ist hier kein Kaffeekränzchen!',
  },
};

/** Sätze für den eingestellten Coach-Stil. */
export const phrasesFor = (style: CoachStyle | undefined) => PHRASES[style || 'nett'];
