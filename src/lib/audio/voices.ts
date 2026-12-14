/** Voice picker: server voices (/api/tts/voices?lang=…) and browser voices of the active language.
 *  Logic as in prototype/app.js (fillVoices), extended by the language. */
import type { Settings } from '../training/settings';
import type { Messages } from '../i18n/locales/en';
import { matchLocale, type Locale } from '../i18n/locales';
import { SERVER_PREFIX } from './voice';

export type VoiceTrait = keyof Messages['voices']['traits'];

/** A server voice as returned by /api/tts/voices. The local Python server only sends `id`, `name` and `group`
 *  (with the German `lokal`); Azure voices also carry the metadata for a translated label. */
export interface ServerVoice {
  id: string;
  name: string;
  group?: 'online' | 'local' | 'lokal';
  lang?: Locale;
  gender?: 'male' | 'female';
  trait?: VoiceTrait;
  drill?: boolean;
}
export interface VoiceGroup { label: string; options: { value: string; label: string }[] }

/** Display name in the active language, e.g. "Florian (male, very natural)", "Drill instructor (Conrad, deep & loud)". */
export function voiceLabel(v: ServerVoice, m: Messages): string {
  if (!v.gender) return v.name; // local server: already a finished (German) label
  const trait = v.trait ? m.voices.traits[v.trait] : '';
  if (v.drill) return `${m.voices.drill} (${v.name}${trait ? ', ' + trait : ''})`;
  return `${v.name} (${m.voices[v.gender]}${trait ? ', ' + trait : ''})`;
}

const groupOf = (v: ServerVoice) => (v.group === 'online' ? 'online' : 'local');

export function voiceGroups(server: ServerVoice[], browser: { voiceURI: string; name: string }[], m: Messages): VoiceGroup[] {
  const groups: VoiceGroup[] = [];
  const grp = (g: 'online' | 'local', label: string) => {
    const vs = server.filter((v) => groupOf(v) === g);
    if (vs.length) groups.push({ label, options: vs.map((v) => ({ value: SERVER_PREFIX + v.id, label: voiceLabel(v, m) })) });
  };
  grp('online', m.voices.online);
  grp('local', m.voices.local);
  if (browser.length) groups.push({ label: m.voices.browser, options: browser.map((v) => ({ value: v.voiceURI, label: v.name.replace(/\s*\(.*\)$/, '') })) });
  if (!groups.length) groups.push({ label: '', options: [{ value: '', label: m.voices.fallback }] });
  return groups;
}

/** Default voice for the coach style: natural online voice, otherwise Piper. `values` only holds voices of the active language. */
export function preferredVoice(values: string[], coachStyle: Settings['coachStyle'], server: ServerVoice[] = []) {
  const drill = coachStyle === 'drill';
  // German ids from the prototype first, then whatever the server marks as (non-)drill voice
  const known = drill ? ['piper:edge:drill', 'piper:de_DE-thorsten_emotional-medium#angry'] : ['piper:edge:florian', 'piper:de_DE-thorsten-high'];
  const marked = server.filter((v) => !!v.drill === drill && v.gender).map((v) => SERVER_PREFIX + v.id);
  return [...known, ...marked].find((v) => values.includes(v)) || values[0];
}

/** Keep the stored choice; decide only once the server voices are loaded. When the language changed, the voice
 *  last chosen for that language comes back, otherwise the preferred one.
 *  Returns the value to show and whether `settings` changed. */
export function chooseVoice(values: string[], serverLoaded: boolean, settings: Settings, locale: Locale, server: ServerVoice[] = []): { value: string | null; changed: boolean } {
  if (!serverLoaded) return { value: values.includes(settings.voiceURI ?? '') ? settings.voiceURI : null, changed: false };
  const pref = preferredVoice(values, settings.coachStyle, server);
  // switch to the natural voices once
  const upgrade = values.includes('piper:edge:florian') && settings.voiceGen !== 3;
  if (upgrade) settings.voiceGen = 3;
  const remembered = settings.voiceByLang?.[locale];
  if (!upgrade && !values.includes(settings.voiceURI ?? '') && remembered && values.includes(remembered)) settings.voiceURI = remembered;
  else if (upgrade || !settings.voiceChosen || !values.includes(settings.voiceURI ?? '')) settings.voiceURI = values.includes(pref) ? pref : values[0];
  return { value: settings.voiceURI, changed: true };
}

/** Browser voices of the active language. */
export const browserVoices = (locale: Locale) =>
  'speechSynthesis' in window ? speechSynthesis.getVoices().filter((v) => matchLocale(v.lang || '') === locale) : [];
