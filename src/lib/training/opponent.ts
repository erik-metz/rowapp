/** Coach boat as an opponent (plan 9). A separate simulated boat: the plan timing (targets, segment changes,
 *  `coachDistAt`/`coachTimeAtDist`) does not depend on it. Pure and testable; `Game` advances it every tick
 *  and the scene only reads `GameState.opponent`. */
import { clamp, speedFromPower } from '../format';
import type { Segment } from './plan';

/** 0 = plan pacer (behaviour before plan 9), 1 = easygoing, 2 = competitive, 3 = hard (with surges in the steady phase). */
export type Aggressiveness = 0 | 1 | 2 | 3;
export const AGGRESSIVENESS: Aggressiveness[] = [0, 1, 2, 3];
/** Default: competitive. Real races in the sprints, but no surges that pull you off your steady-state target. */
export const DEFAULT_AGGRESSIVENESS: Aggressiveness = 2;
export const toAggressiveness = (x: unknown): Aggressiveness =>
  (AGGRESSIVENESS as unknown[]).includes(x) ? (x as Aggressiveness) : DEFAULT_AGGRESSIVENESS;

/** What the opponent is doing right now. */
export type OpponentPhase =
  | 'plan'      // level 0: follows the plan's target speed exactly
  | 'alongside' // warm-up, cool-down or a drill: rows next to you
  | 'band'      // steady phase: target speed with a rubber band
  | 'surge'     // steady phase, level 3: 20 s attack
  | 'lineup'    // last seconds before a sprint: moves just ahead of you
  | 'attack'    // sprint (from 1 s before it): above your sprint power
  | 'final'     // last 10 s of a sprint: pushes once more
  | 'pace';     // intervals and test steps: exact pacemaker

export interface OpponentState {
  level: Aggressiveness;
  /** manual "row alongside" switch, e.g. for technique drills (applies at every level) */
  alongside: boolean;
  /** distance (m) */
  d: number;
  /** current speed (m/s) */
  v: number;
  /** level 0: distance ahead of the plan, collected during alongside phases */
  offset: number;
  /** slow average of your power during the current sprint (W), 0 outside sprints */
  sprintRef: number;
  /** who leads (with hysteresis), null before the first lead */
  lead: 'you' | 'coach' | null;
  phase: OpponentPhase;
  /** segment index of the last overtake bonus (one per sprint) */
  bonusSeg: number;
  overtakes: number;
  /** time (ms) of the last taunt, and how many there were (to alternate phrases) */
  tauntAt: number;
  taunts: number;
}

export const createOpponent = (level: Aggressiveness = 0): OpponentState => ({
  level, alongside: false, d: 0, v: 0, offset: 0, sprintRef: 0, lead: null, phase: level ? 'alongside' : 'plan',
  bonusSeg: -1, overtakes: 0, tauntAt: -1e9, taunts: 0,
});

/** You, as the opponent sees you. */
export interface OpponentYou {
  /** distance (m) */
  d: number;
  /** current (smoothed) power, 0 when not rowing */
  power: number;
}

/** Where in the plan you are. */
export interface OpponentSegment {
  seg: Segment;
  /** seconds since the segment started / until it ends (plan time) */
  into: number;
  left: number;
  next?: Segment;
  /** seconds until the next segment starts */
  nextIn: number;
  /** row alongside, whatever the segment (drills); `seg.alongside` does the same per segment */
  alongside?: boolean;
}

/** Sprint power above yours, per level. */
export const SPRINT_EXTRA = [0, 0.05, 0.075, 0.1] as const;
/** Steady phase: largest slow-down while waiting for you, per level (more aggressive = waits less). */
export const BAND_WAIT = [0, 0.35, 0.3, 0.25] as const;
/** Steady phase: largest speed-up when you are far ahead. */
export const BAND_BOOST = 0.3;
/** Rubber band: waits when you are more than `behind` m back, catches up when you are more than `ahead` m in front. */
export const BAND = { behind: 15, ahead: 25, perMetre: 0.02 } as const;
/** The attack starts this many seconds before the sprint. */
export const ATTACK_EARLY = 1;
export const FINAL_PUSH = 10;
/** Before a sprint the opponent lines up this far ahead of you, from `LINEUP_TIME` s before it. */
export const LINEUP_GAP = 3;
export const LINEUP_TIME = 15;
/** Level 3: a surge of `SURGE.dur` s every `SURGE.every` s of a steady phase, starting after `SURGE.first` s. */
export const SURGE = { first: 60, every: 180, dur: 20, factor: 1.1 } as const;
/** Lead changes only beyond this gap (m), so two boats side by side do not flicker. */
export const LEAD_HYSTERESIS = 1;
export const OVERTAKE_BONUS = 30;
/** At least this long between two taunts. */
export const TAUNT_GAP_MS = 30000;

const EASY = ['warm', 'cool'];
const PACE = ['work', 'rest', 'step'];

/** After a surge, the band needs this long to give back the lead it built, so a surge ends at least this long
 *  before the line-up: with the short steady pieces before a sprint (moderate rate ladder) a late surge left the
 *  opponent 10 m ahead at the start of the sprint. */
export const SURGE_SETTLE = 45;

/** Is a level-3 surge running at this point of a steady segment? Ends well before the line-up for a sprint. */
export function inSurge(into: number, left: number): boolean {
  if (into < SURGE.first) return false;
  const k = Math.floor((into - SURGE.first) / SURGE.every);
  const start = SURGE.first + k * SURGE.every, end = start + SURGE.dur;
  return into < end && end <= into + left - LINEUP_TIME - SURGE_SETTLE;
}

export function opponentPhase(c: OpponentSegment, level: Aggressiveness): OpponentPhase {
  if (c.alongside || c.seg.alongside) return 'alongside';
  if (!level) return 'plan';
  if (EASY.includes(c.seg.kind)) return 'alongside';
  if (c.seg.kind === 'sprint') return c.left <= FINAL_PUSH ? 'final' : 'attack';
  const sprintNext = c.next?.kind === 'sprint' && !c.next.alongside;
  if (sprintNext && c.nextIn <= ATTACK_EARLY) return 'attack';
  if (sprintNext && c.nextIn <= LINEUP_TIME) return 'lineup';
  if (PACE.includes(c.seg.kind)) return 'pace';
  return level >= 3 && inSurge(c.into, c.left) ? 'surge' : 'band';
}

/** Alongside / line-up: largest speed difference to you while closing the gap (m/s). */
export const FOLLOW_MAX = 1;

/** Speed that closes the gap to `target` m (positive = opponent ahead), at most `FOLLOW_MAX` m/s faster or slower than you. */
const follow = (gap: number, target: number, vYou: number) => Math.max(0, vYou + clamp(-(gap - target) * 0.1, -FOLLOW_MAX, FOLLOW_MAX));

/** Rubber band around the target speed `v`. */
function band(v: number, gap: number, level: Aggressiveness) {
  if (gap > BAND.behind) return v * (1 - Math.min(BAND_WAIT[level], (gap - BAND.behind) * BAND.perMetre));
  if (gap < -BAND.ahead) return v * (1 + Math.min(BAND_BOOST, (-gap - BAND.ahead) * BAND.perMetre));
  return v;
}

/** Speed of the coach boat (m/s). Pure: depends only on its inputs. */
export function coachSpeed(state: Pick<OpponentState, 'd' | 'sprintRef'>, you: OpponentYou, c: OpponentSegment, level: Aggressiveness): number {
  const gap = state.d - you.d, vYou = speedFromPower(you.power);
  switch (opponentPhase(c, level)) {
    case 'plan': case 'pace': return c.seg.v;
    case 'alongside': return follow(gap, 0, vYou);
    case 'lineup': return follow(gap, LINEUP_GAP, vYou);
    case 'band': return band(c.seg.v, gap, level);
    case 'surge': return Math.max(band(c.seg.v, gap, level), c.seg.v * SURGE.factor);
    case 'attack': case 'final': {
      const sprint = c.seg.kind === 'sprint' ? c.seg : c.next!;
      const extra = 1 + SPRINT_EXTRA[level];
      const final = c.seg.kind === 'sprint' && c.left <= FINAL_PUSH;
      return speedFromPower(Math.max(sprint.watt, state.sprintRef) * extra * (final ? extra : 1));
    }
  }
}

/** Advance the opponent by `dt` seconds of rowing. Level 0 outside alongside phases: `planDist` (the old coach
 *  distance, `coachDistAt(plan, elapsed)`) plus what was gained or lost alongside. */
export function stepOpponent(o: OpponentState, you: OpponentYou, c: OpponentSegment, dt: number, planDist: number) {
  const phase = opponentPhase(c, o.level);
  o.phase = phase;
  // your sprint power, averaged over ~6 s, so a late kick can beat the opponent
  if (phase === 'attack' || phase === 'final') o.sprintRef = o.sprintRef ? o.sprintRef + (you.power - o.sprintRef) * Math.min(1, dt / 6) : you.power;
  else o.sprintRef = 0;
  if (phase === 'plan') { o.d = planDist + o.offset; o.v = c.seg.v; return; }
  o.v = coachSpeed(o, you, c, o.level);
  o.d += o.v * dt;
  if (!o.level) o.offset = o.d - planDist;
}

/** Update who leads; returns the new leader when the lead changed (not for the first lead). */
export function updateLead(o: OpponentState, youD: number): 'you' | 'coach' | null {
  const gap = o.d - youD;
  const lead = gap > LEAD_HYSTERESIS ? 'coach' : gap < -LEAD_HYSTERESIS ? 'you' : o.lead;
  const prev = o.lead;
  o.lead = lead;
  return prev && lead !== prev ? lead : null;
}

/** Spoken opponent lines of one coach style. */
export interface OpponentLines {
  /** you overtook the coach boat in a sprint (spoken with `say`) */
  overtake: string[];
  /** the coach boat starts a surge (taunt, `hint`) */
  attack: string[];
  /** the coach boat overtook you during an attack (taunt, `hint`) */
  passed: string[];
}
