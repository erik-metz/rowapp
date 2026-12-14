/** Einstellungen unter `ruderspiel.settings`, Standardwerte und Korrekturen wie im Prototyp. */
import { store } from '../store';
import type { CoachStyle } from '../coach/phrases';
import type { Intensity, Mode } from './plan';
import type { MetroMode } from '../audio/metronome';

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
  rate: number;
  coachStyle: CoachStyle;
  metro: MetroMode;
}

export const DEFAULT_SETTINGS: Settings = { mode: 'time', amount: 30, intensity: 'mod', ref: 35, voice: true, best: true, voiceURI: null, rate: 1.0, coachStyle: 'nett', metro: 'undzug' };

export function loadSettings(): Settings {
  const s: Settings = Object.assign({}, DEFAULT_SETTINGS, store.get<Partial<Settings>>('settings', {}));
  // Der alte Startwert 60 W war für den WP1000 viel zu hoch (Kalibrier-Fahrt: 700 m in 5:21 ≈ 29 W).
  // Nur korrigieren, wenn der Wert nie bewusst gesetzt wurde.
  if (s.ref === 60 && !s.refSet) s.ref = 35;
  return s;
}

/** Ein gemeinsames Einstellungsobjekt für die ganze Seite (wie `settings` im Prototyp). */
export const settings: Settings = { ...DEFAULT_SETTINGS };
let loaded = false;
export function ensureSettings(): Settings {
  if (!loaded && typeof window !== 'undefined') { Object.assign(settings, loadSettings()); loaded = true; }
  return settings;
}
export const saveSettings = () => store.set('settings', settings);
