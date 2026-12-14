/** Stimmenauswahl: Server-Stimmen (/api/tts/voices) und Browser-Stimmen. Logik unverändert aus prototype/app.js (fillVoices). */
import type { Settings } from '../training/settings';
import { SERVER_PREFIX } from './voice';

export interface ServerVoice { id: string; name: string; group?: 'online' | 'lokal' }
export interface VoiceGroup { label: string; options: { value: string; label: string }[] }

export function voiceGroups(server: ServerVoice[], browser: { voiceURI: string; name: string }[]): VoiceGroup[] {
  const groups: VoiceGroup[] = [];
  const grp = (g: string, label: string) => {
    const vs = server.filter((v) => (v.group || 'lokal') === g);
    if (vs.length) groups.push({ label, options: vs.map((v) => ({ value: SERVER_PREFIX + v.id, label: v.name })) });
  };
  grp('online', 'Natürliche Stimmen (online, empfohlen)');
  grp('lokal', 'Offline-Stimmen (Piper)');
  if (browser.length) groups.push({ label: 'Browser-Stimmen', options: browser.map((v) => ({ value: v.voiceURI, label: v.name.replace(/\s*\(.*\)$/, '') })) });
  if (!groups.length) groups.push({ label: '', options: [{ value: '', label: 'Standardstimme' }] });
  return groups;
}

/** Passende Standardstimme zum Coach-Stil: natürliche Online-Stimme, sonst Piper. */
export function preferredVoice(values: string[], coachStyle: Settings['coachStyle']) {
  const drill = coachStyle === 'drill';
  const order = drill ? ['piper:edge:drill', 'piper:de_DE-thorsten_emotional-medium#angry'] : ['piper:edge:florian', 'piper:de_DE-thorsten-high'];
  return order.find((v) => values.includes(v)) || values[0];
}

/** Gespeicherte Wahl behalten; erst entscheiden, wenn die Server-Stimmen geladen sind.
 *  Gibt den anzuzeigenden Wert zurück und ob `settings` geändert wurde. */
export function chooseVoice(values: string[], serverLoaded: boolean, settings: Settings): { value: string | null; changed: boolean } {
  if (!serverLoaded) return { value: values.includes(settings.voiceURI ?? '') ? settings.voiceURI : null, changed: false };
  const pref = preferredVoice(values, settings.coachStyle);
  // einmalig auf die natürlichen Stimmen umstellen
  const upgrade = values.includes('piper:edge:florian') && settings.voiceGen !== 3;
  if (upgrade) settings.voiceGen = 3;
  if (upgrade || !settings.voiceChosen || !values.includes(settings.voiceURI ?? '')) settings.voiceURI = values.includes(pref) ? pref : values[0];
  return { value: settings.voiceURI, changed: true };
}

export const browserGermanVoices = () =>
  'speechSynthesis' in window ? speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith('de')) : [];
