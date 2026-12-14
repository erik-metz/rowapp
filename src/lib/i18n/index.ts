/** UI language: typed dictionaries per locale, English bundled, the others loaded on demand.
 *  A small subscribable store for React (`useSyncExternalStore`); no locale routing – the app is a client-side single page. */
import en, { type Messages } from './locales/en';
import { DEFAULT_LOCALE, LOCALE_INFO, type Locale } from './locales';
import { makeFmt, type Fmt } from '../format';

export type { Messages };
export * from './locales';

/** One loader per locale; each becomes its own chunk. */
const LOADERS: Record<Locale, () => Promise<{ default: Messages }>> = {
  en: async () => ({ default: en }),
  de: () => import('./locales/de'),
  es: () => import('./locales/es'),
  fr: () => import('./locales/fr'),
  it: () => import('./locales/it'),
  pt: () => import('./locales/pt'),
  nl: () => import('./locales/nl'),
  pl: () => import('./locales/pl'),
  'zh-Hans': () => import('./locales/zh-Hans'),
  ja: () => import('./locales/ja'),
};

const cache = new Map<Locale, Messages>([['en', en]]);

export async function loadMessages(locale: Locale): Promise<Messages> {
  const hit = cache.get(locale);
  if (hit) return hit;
  const m = (await LOADERS[locale]()).default;
  cache.set(locale, m);
  return m;
}

export interface I18nState {
  locale: Locale;
  /** BCP 47 tag for `Intl` and speech */
  tag: string;
  m: Messages;
  fmt: Fmt;
}

const make = (locale: Locale, m: Messages): I18nState => ({ locale, tag: LOCALE_INFO[locale].tag, m, fmt: makeFmt(LOCALE_INFO[locale].tag) });

let state: I18nState = make(DEFAULT_LOCALE, en);
let wanted: Locale = DEFAULT_LOCALE;
const listeners = new Set<() => void>();

export const i18n = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
  /** Switch the language (loads its dictionary first). Sets `<html lang>` in the browser. */
  async set(locale: Locale) {
    wanted = locale;
    const m = await loadMessages(locale);
    if (wanted !== locale) return; // a newer request won
    if (state.locale !== locale || state.m !== m) state = make(locale, m);
    if (typeof document !== 'undefined') document.documentElement.lang = locale;
    listeners.forEach((l) => l());
  },
};
