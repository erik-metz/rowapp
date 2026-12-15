/** Technique drill catalog (Plan 10) – language-neutral data. The texts (name, one-sentence cue, reminder) live in
 *  the `technique` section of every locale file, for the friendly coach and the drill instructor. */
import type { IssueKey } from '../coach/phrases';

export const DRILL_IDS = [
  // A. sequence and body parts (pick-drill family)
  'arms-only', 'arms-body', 'quarter-slide', 'half-slide', 'full-slide', 'pick-drill', 'reverse-pick', 'legs-only', 'legs-body', 'recovery-sequence',
  // B. catch
  'catch-pause', 'quick-catch', 'hang',
  // C. drive
  'legs-first-10', 'connected-drive', 'smooth-pressure', 'power-10',
  // D. finish
  'finish-pause', 'draw-through',
  // E. recovery, ratio and rhythm
  'hands-away-pause', 'ratio-1-2', 'slow-slide', 'low-rate-power',
  // F. posture and relaxation
  'loose-grip', 'low-shoulders', 'breathing', 'neutral-back', 'relax-recovery',
  // G. feel and awareness
  'listen-water', 'quiet-slide', 'eyes-closed', 'feet-out',
] as const;
export type DrillId = (typeof DRILL_IDS)[number];

export type DrillCategory = 'sequence' | 'catch' | 'drive' | 'finish' | 'recovery' | 'posture' | 'feel';
export const DRILL_CATEGORIES: DrillCategory[] = ['sequence', 'catch', 'drive', 'finish', 'recovery', 'posture', 'feel'];
export type DrillLevel = 'basic' | 'advanced';
/** What a drill needs from the rowing machine (see the device profile). */
export type Requirement = 'waterTank' | 'adjustableStraps' | 'forceCurve';
/** Plan phases a drill may run in (never sprint, work, step or test). */
export type DrillPhase = 'warm' | 'base' | 'rest' | 'cool';

/** One stage of a drill sequence; `strokes: 0` = until the slot ends. */
export interface DrillStep { drill: DrillId; strokes: number }
export type DrillFormat = { strokes: number } | { seconds: number } | { steps: DrillStep[] };

export interface DrillTargets {
  /** fraction of the segment power; `null` = no power target (never "more pressure") */
  powerFactor?: number | null;
  /** stroke-rate cap (the lower of this and the segment rate) */
  spm?: number;
  /** stroke-rate change against the segment */
  spmDelta?: number;
}

export interface Drill {
  id: DrillId;
  category: DrillCategory;
  level: DrillLevel;
  phases: DrillPhase[];
  format: DrillFormat;
  targets?: DrillTargets;
  /** pacer figure: fraction of the full stroke used (arms only ≈ 0.35 … full slide 1) */
  motion?: { range: number };
  /** analysis findings it helps with (used by "by need", Plan 10.3) */
  issues: IssueKey[];
  requires?: Requirement[];
  /** only with the opt-in setting (eyes closed, feet out) */
  optIn?: boolean;
  /** only used as a stage of a sequence, never picked on its own */
  stepOnly?: boolean;
}

/** Range of motion per sequence stage (Plan 7: arms only ≈ 30–40 % of the full length, full slide 100 %). */
export const RANGE = { arms: 0.35, armsBody: 0.55, quarter: 0.7, half: 0.8, full: 1 } as const;

const ALL: DrillPhase[] = ['warm', 'base', 'cool'];
const BASE: DrillPhase[] = ['base'];
const CALM: DrillPhase[] = ['base', 'rest', 'cool'];
const noPower = (spm = 20): DrillTargets => ({ powerFactor: null, spm });

export const DRILLS: Drill[] = [
  { id: 'arms-only', category: 'sequence', level: 'basic', phases: ALL, format: { strokes: 10 }, targets: noPower(), motion: { range: RANGE.arms }, issues: ['armsEarly'] },
  { id: 'arms-body', category: 'sequence', level: 'basic', phases: ALL, format: { strokes: 10 }, targets: noPower(), motion: { range: RANGE.armsBody }, issues: ['earlyDrop'] },
  { id: 'quarter-slide', category: 'sequence', level: 'basic', phases: ALL, format: { strokes: 10 }, targets: noPower(), motion: { range: RANGE.quarter }, issues: ['dip'] },
  { id: 'half-slide', category: 'sequence', level: 'basic', phases: ALL, format: { strokes: 10 }, targets: noPower(), motion: { range: RANGE.half }, issues: ['dip'] },
  { id: 'full-slide', category: 'sequence', level: 'basic', phases: ['warm', 'cool'], format: { strokes: 10 }, targets: noPower(), motion: { range: RANGE.full }, issues: [], stepOnly: true },
  { id: 'pick-drill', category: 'sequence', level: 'basic', phases: ['warm', 'base'], targets: noPower(), issues: ['armsEarly', 'dip', 'earlyDrop'],
    format: { steps: [{ drill: 'arms-only', strokes: 5 }, { drill: 'arms-body', strokes: 5 }, { drill: 'quarter-slide', strokes: 5 }, { drill: 'half-slide', strokes: 5 }, { drill: 'full-slide', strokes: 5 }] } },
  { id: 'reverse-pick', category: 'sequence', level: 'basic', phases: ['base', 'cool'], targets: noPower(), issues: ['armsEarly', 'dip'],
    format: { steps: [{ drill: 'full-slide', strokes: 5 }, { drill: 'half-slide', strokes: 5 }, { drill: 'quarter-slide', strokes: 5 }, { drill: 'arms-body', strokes: 5 }, { drill: 'arms-only', strokes: 5 }] } },
  { id: 'legs-only', category: 'sequence', level: 'basic', phases: BASE, format: { strokes: 12 }, targets: noPower(), issues: ['latePeak', 'armsEarly'] },
  { id: 'legs-body', category: 'sequence', level: 'basic', phases: BASE, format: { strokes: 10 }, targets: noPower(), issues: ['earlyDrop'] },
  { id: 'recovery-sequence', category: 'sequence', level: 'basic', phases: ['base', 'cool'], format: { seconds: 60 }, issues: ['rushed'] },

  { id: 'catch-pause', category: 'catch', level: 'basic', phases: BASE, format: { strokes: 10 }, targets: noPower(18), issues: ['startSlow'] },
  { id: 'quick-catch', category: 'catch', level: 'basic', phases: BASE, format: { strokes: 20 }, issues: ['startSlow'] },
  { id: 'hang', category: 'catch', level: 'basic', phases: BASE, format: { seconds: 60 }, issues: ['armsEarly', 'latePeak'] },

  { id: 'legs-first-10', category: 'drive', level: 'basic', phases: BASE, format: { seconds: 60 }, issues: ['latePeak', 'armsEarly'] },
  { id: 'connected-drive', category: 'drive', level: 'basic', phases: BASE, format: { seconds: 60 }, issues: ['dip'] },
  { id: 'smooth-pressure', category: 'drive', level: 'basic', phases: BASE, format: { seconds: 60 }, issues: ['jagged'] },
  { id: 'power-10', category: 'drive', level: 'advanced', phases: BASE, format: { strokes: 10 }, targets: { powerFactor: 1.3 }, issues: ['startSlow'] },

  { id: 'finish-pause', category: 'finish', level: 'basic', phases: BASE, format: { strokes: 10 }, targets: noPower(18), issues: ['abruptEnd'] },
  { id: 'draw-through', category: 'finish', level: 'basic', phases: BASE, format: { seconds: 60 }, issues: ['abruptEnd'] },

  { id: 'hands-away-pause', category: 'recovery', level: 'basic', phases: ['base', 'cool'], format: { strokes: 10 }, targets: noPower(18), issues: ['rushed'] },
  { id: 'ratio-1-2', category: 'recovery', level: 'basic', phases: ['base', 'cool'], format: { seconds: 60 }, issues: ['rushed'] },
  { id: 'slow-slide', category: 'recovery', level: 'basic', phases: ['warm', 'base', 'cool'], format: { seconds: 60 }, targets: { spmDelta: -2 }, issues: ['rushed'] },
  { id: 'low-rate-power', category: 'recovery', level: 'basic', phases: BASE, format: { seconds: 60 }, targets: { powerFactor: 1, spm: 18 }, issues: ['startSlow'] },

  { id: 'loose-grip', category: 'posture', level: 'basic', phases: CALM, format: { seconds: 60 }, issues: [] },
  { id: 'low-shoulders', category: 'posture', level: 'basic', phases: CALM, format: { seconds: 60 }, issues: [] },
  { id: 'breathing', category: 'posture', level: 'basic', phases: CALM, format: { seconds: 60 }, issues: [] },
  { id: 'neutral-back', category: 'posture', level: 'basic', phases: ['warm', 'base', 'cool'], format: { seconds: 60 }, issues: [] },
  { id: 'relax-recovery', category: 'posture', level: 'basic', phases: CALM, format: { seconds: 60 }, issues: ['rushed'] },

  { id: 'listen-water', category: 'feel', level: 'basic', phases: BASE, format: { seconds: 60 }, issues: ['jagged', 'startSlow'], requires: ['waterTank'] },
  { id: 'quiet-slide', category: 'feel', level: 'basic', phases: ['base', 'cool'], format: { seconds: 60 }, issues: ['rushed'] },
  { id: 'eyes-closed', category: 'feel', level: 'advanced', phases: BASE, format: { strokes: 10 }, issues: [], optIn: true },
  { id: 'feet-out', category: 'feel', level: 'advanced', phases: BASE, format: { seconds: 60 }, issues: ['abruptEnd'], requires: ['adjustableStraps'], optIn: true },
];

const BY_ID = new Map(DRILLS.map((d) => [d.id, d]));
export const drillById = (id: DrillId): Drill => BY_ID.get(id)!;

/** Strokes a drill takes, or null for timed drills (sequences: the sum of their stages). */
export function drillStrokes(d: Drill): number | null {
  const f = d.format;
  if ('strokes' in f) return f.strokes;
  if ('steps' in f) return f.steps.reduce((n, s) => n + s.strokes, 0);
  return null;
}

/** Plan 7: the build-up warm-up (arms → arms + body → quarter → half → full slide), counted in strokes.
 *  `short` = 3 stages, `normal` = 5 stages; the last stage runs until the warm-up ends. */
export function warmupSteps(len: 'short' | 'normal'): DrillStep[] {
  return len === 'short'
    ? [{ drill: 'arms-only', strokes: 10 }, { drill: 'arms-body', strokes: 10 }, { drill: 'full-slide', strokes: 0 }]
    : [{ drill: 'arms-only', strokes: 10 }, { drill: 'arms-body', strokes: 10 }, { drill: 'quarter-slide', strokes: 10 }, { drill: 'half-slide', strokes: 10 }, { drill: 'full-slide', strokes: 0 }];
}
/** Plan 7: the cool-down in reverse (full slide easy before it → half → arms + body → arms only until the end). */
export function cooldownSteps(len: 'short' | 'normal'): DrillStep[] {
  return len === 'short'
    ? [{ drill: 'arms-body', strokes: 10 }, { drill: 'arms-only', strokes: 0 }]
    : [{ drill: 'half-slide', strokes: 10 }, { drill: 'arms-body', strokes: 10 }, { drill: 'arms-only', strokes: 0 }];
}
