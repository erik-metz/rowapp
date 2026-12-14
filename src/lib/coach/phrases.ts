/** Voice coach: types and language-neutral data. The texts live in the locale files
 *  (`src/lib/i18n/locales/*.ts`); the German texts are byte-identical to prototype/app.js. */
import type { Segment } from '../training/plan';

export type IssueKey = 'startSlow' | 'latePeak' | 'earlyDrop' | 'dip' | 'abruptEnd' | 'jagged' | 'rushed' | 'armsEarly';
export const ISSUE_KEYS: IssueKey[] = ['startSlow', 'latePeak', 'earlyDrop', 'dip', 'abruptEnd', 'jagged', 'rushed', 'armsEarly'];

/** Coach style. Stored settings from the prototype use `nett` for the friendly coach; `loadSettings` migrates it. */
export type CoachStyle = 'friendly' | 'drill';
export const COACH_STYLES: CoachStyle[] = ['friendly', 'drill'];

/** Part of the drive a technique issue belongs to (highlighted in the force chart). */
export type Region = 'legs' | 'back' | 'arms' | 'all';
export const ISSUE_REGION: Record<IssueKey, Region> = {
  startSlow: 'legs', latePeak: 'legs', earlyDrop: 'back', dip: 'back', abruptEnd: 'arms', jagged: 'all', rushed: 'all', armsEarly: 'legs',
};

export interface IssueText {
  short: string;
  /** to read (HTML with <b>) */
  text: string;
  /** short spoken cues (used in turn) */
  say: string[];
}

/** Everything the coach says in one style. */
export interface Phrases {
  ready: () => string;
  /** start of the workout; `s` is the first segment */
  go: (s: Segment) => string;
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
  /** sample for the voice test button */
  test: () => string;
}

/** All coach texts of one language. */
export interface CoachTexts {
  issues: Record<IssueKey, IssueText>;
  friendly: Phrases;
  drill: Phrases;
  /** warm-up and cool-down: always calm and in the friendly tone */
  easy: { sHigh: (s: Segment) => string; pHigh: (s: Segment) => string };
}

/** Phrases for a coach style (friendly if unset). */
export const phrasesFor = (coach: CoachTexts, style: CoachStyle | undefined) => coach[style || 'friendly'];
