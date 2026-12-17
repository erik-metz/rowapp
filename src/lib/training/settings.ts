/** Settings under `ruderspiel.settings`, defaults and corrections as in the prototype. */
import type { Calibration } from '../rower/calibration';
import { store } from '../store';
import type { CoachStyle } from '../coach/phrases';
import { isLocale, type Locale } from '../i18n/locales';
import type { Intensity, Mode } from './plan';
import type { MetroMode } from '../audio/metronome';
import { DEFAULT_DEVICE, DEFAULT_TECHNIQUE, isExperience, migrateDevice, migrateTechnique, type DeviceProfile, type Experience, type TechniqueSettings } from '../technique/settings';
import { toAggressiveness, type Aggressiveness } from './opponent';
import { VIEW_DISTANCES, type ViewDistance } from '../ui/viewStyle';

export interface Settings {
  mode: Mode;
  amount: number;
  intensity: Intensity;
  ref: number;
  refSet?: boolean;
  voice: boolean;
  best: boolean;
  voiceURI: string | null;
  voiceChosen?: boolean;
  voiceGen?: number;
  /** voice last chosen per language, restored when switching back */
  voiceByLang?: Partial<Record<Locale, string>>;
  rate: number;
  coachStyle: CoachStyle;
  metro: MetroMode;
  /** UI language picked by the user; unset = browser language */
  lang?: Locale;
  /** technique drills and the build-up warm-up (Plan 10 / Plan 7) */
  technique: TechniqueSettings;
  /** answer to the experience question; unset = not asked yet */
  experience?: Experience;
  /** the rowing machine (drills declare what they need) */
  device: DeviceProfile;
  /** coach boat aggressiveness 0–3; unset = DEFAULT_AGGRESSIVENESS (see training/opponent.ts) */
  opponent?: Aggressiveness;
  /** maximum heart rate set by hand (bpm); wins over the estimate from `birthYear` */
  hrMax?: number;
  /** resting heart rate from the profile (bpm): heart-rate zones from the reserve (Karvonen) */
  hrRest?: number;
  /** for the maximum heart-rate estimate 208 − 0.7 × age */
  birthYear?: number;
  /** RowApp Sensor calibration (rower/calibration.ts); unset = the WP1000 defaults */
  calibration?: Calibration;
  /** reading distance of the new workout display; unset = normal */
  viewDistance?: ViewDistance;
}

export const DEFAULT_SETTINGS: Settings = { mode: 'time', amount: 30, intensity: 'mod', ref: 35, voice: true, best: true, voiceURI: null, rate: 1.0, coachStyle: 'friendly', metro: 'andStroke',
  technique: { ...DEFAULT_TECHNIQUE }, device: { ...DEFAULT_DEVICE } };

/** Values written by the prototype (German names) → current names. */
const LEGACY_COACH: Record<string, CoachStyle> = { nett: 'friendly' };
const LEGACY_METRO: Record<string, MetroMode> = { zug: 'stroke', undzug: 'andStroke' };

/** Bring stored settings (possibly from the prototype) up to date. Pure, so it can be tested. */
export function migrateSettings(stored: Partial<Settings> & Record<string, unknown>): Settings {
  const s: Settings = Object.assign({}, DEFAULT_SETTINGS, stored);
  if (LEGACY_COACH[s.coachStyle]) s.coachStyle = LEGACY_COACH[s.coachStyle];
  if (LEGACY_METRO[s.metro]) s.metro = LEGACY_METRO[s.metro];
  if (s.lang !== undefined && !isLocale(s.lang)) delete s.lang;
  s.technique = migrateTechnique(stored.technique);
  s.device = migrateDevice(stored.device);
  if (s.experience !== undefined && !isExperience(s.experience)) delete s.experience;
  if (s.opponent !== undefined) s.opponent = toAggressiveness(s.opponent);
  // the classic training view was removed (Plan 5): drop the old choice
  delete (s as unknown as Record<string, unknown>).trainingView;
  if (s.viewDistance !== undefined && !VIEW_DISTANCES.includes(s.viewDistance)) delete s.viewDistance;
  if (s.calibration !== undefined) {
    const c = s.calibration as Partial<Calibration> | null;
    const ok = (v: unknown, lo: number, hi: number) => typeof v === 'number' && v >= lo && v <= hi;
    if (!c || typeof c !== 'object') delete s.calibration;
    else s.calibration = { at: typeof c.at === 'string' ? c.at : '', ...(ok(c.inertia, 0.05, 5) ? { inertia: c.inertia } : {}), ...(ok(c.dragRatio, 0.006, 0.06) ? { dragRatio: c.dragRatio } : {}) };
  }
  // The old default of 60 W was far too high for the WP1000 (calibration run: 700 m in 5:21 ≈ 29 W).
  // Only correct it if the value was never set on purpose.
  if (s.ref === 60 && !s.refSet) s.ref = 35;
  return s;
}

/** Coach boat aggressiveness to use (the stored one or the default). */
export const opponentLevel = (s: Pick<Settings, 'opponent'>): Aggressiveness => toAggressiveness(s.opponent);

export const loadSettings = (): Settings => migrateSettings(store.get<Partial<Settings> & Record<string, unknown>>('settings', {}));

/** One shared settings object for the whole page (like `settings` in the prototype). */
export const settings: Settings = { ...DEFAULT_SETTINGS, technique: { ...DEFAULT_TECHNIQUE }, device: { ...DEFAULT_DEVICE } };
let loaded = false;
export function ensureSettings(): Settings {
  if (!loaded && typeof window !== 'undefined') { Object.assign(settings, loadSettings()); loaded = true; }
  return settings;
}
/** Called after every save (the account sync pushes the settings to the profile). */
export const settingsHooks: { onSave: () => void } = { onSave: () => {} };
export const saveSettings = () => { store.set('settings', settings); settingsHooks.onSave(); };
