/** Technique settings, experience profile and device profile (Plan 10). Stored inside the shared settings object
 *  (`Settings.technique`, `.experience`, `.device`); `migrate*` fill in defaults for older stored settings. */
import type { DrillLevel, Requirement } from './catalog';

export type Frequency = 'few' | 'normal' | 'many';
export const FREQUENCIES: Frequency[] = ['few', 'normal', 'many'];
export type Experience = 'new' | 'some' | 'experienced' | 'competitive';
export const EXPERIENCES: Experience[] = ['new', 'some', 'experienced', 'competitive'];
export type RowerType = 'water' | 'air' | 'magnetic' | 'other';
export const ROWER_TYPES: RowerType[] = ['water', 'air', 'magnetic', 'other'];
export type WarmupLength = 'short' | 'normal';
export const LEVELS: DrillLevel[] = ['basic', 'advanced'];

export interface TechniqueSettings {
  /** "Include technique": drills in the calm phases of the workout */
  on: boolean;
  freq: Frequency;
  level: DrillLevel;
  /** feet out, eyes closed (only together with the advanced level) */
  optIn: boolean;
  /** Plan 7: build-up warm-up and reverse cool-down */
  warmup: boolean;
  warmupLen: WarmupLength;
}

/** The rowing machine; whether it sends force curves is detected at runtime (ESP Rowing Monitor extended service). */
export interface DeviceProfile { type: RowerType; straps: boolean }

export const DEFAULT_TECHNIQUE: TechniqueSettings = { on: false, freq: 'normal', level: 'basic', optIn: false, warmup: false, warmupLen: 'normal' };
export const DEFAULT_DEVICE: DeviceProfile = { type: 'water', straps: true };

/** Defaults an experience answer sets (every value stays editable). */
export function experienceDefaults(e: Experience): TechniqueSettings {
  switch (e) {
    case 'new': return { on: true, freq: 'many', level: 'basic', optIn: false, warmup: true, warmupLen: 'normal' };
    case 'some': return { on: true, freq: 'normal', level: 'basic', optIn: false, warmup: false, warmupLen: 'normal' };
    case 'experienced': return { on: false, freq: 'few', level: 'advanced', optIn: false, warmup: false, warmupLen: 'short' };
    case 'competitive': return { on: false, freq: 'few', level: 'advanced', optIn: false, warmup: false, warmupLen: 'short' };
  }
}
/** "New to rowing": the coach explains first and names the drill after it. */
export const descriptionFirst = (e: Experience | undefined) => e === 'new';

const pick = <T>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

export function migrateTechnique(x: unknown): TechniqueSettings {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const d = DEFAULT_TECHNIQUE;
  return {
    on: bool(o.on, d.on), freq: pick(o.freq, FREQUENCIES, d.freq), level: pick(o.level, LEVELS, d.level),
    optIn: bool(o.optIn, d.optIn), warmup: bool(o.warmup, d.warmup), warmupLen: pick(o.warmupLen, ['short', 'normal'] as const, d.warmupLen),
  };
}
export function migrateDevice(x: unknown): DeviceProfile {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return { type: pick(o.type, ROWER_TYPES, DEFAULT_DEVICE.type), straps: bool(o.straps, DEFAULT_DEVICE.straps) };
}
export const isExperience = (x: unknown): x is Experience => EXPERIENCES.includes(x as Experience);

/** What the machine offers, for the drills' `requires`. */
export function deviceCaps(p: DeviceProfile, forceCurve: boolean): Set<Requirement> {
  const caps = new Set<Requirement>();
  if (p.type === 'water') caps.add('waterTank');
  if (p.straps) caps.add('adjustableStraps');
  if (forceCurve) caps.add('forceCurve');
  return caps;
}

/** Technique changes the workout, so personal bests and the ghost boat only compare runs with the same setting. */
export const techniqueActive = (t: TechniqueSettings | undefined) => !!t && (t.on || t.warmup);
export const techKey = (key: string, t: TechniqueSettings | undefined) => (key !== 'test' && techniqueActive(t) ? `${key}|tech` : key);
