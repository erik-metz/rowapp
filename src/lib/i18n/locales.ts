/** Supported UI languages. To add one: add it here, add `locales/<code>.ts` (typed as `Messages`),
 *  register its loader in `./index.ts` and add voices for it in `src/lib/server/tts.ts`. */
export const LOCALES = ["en", "de", "es", "fr", "it", "pt", "nl", "pl", "zh-Hans", "ja"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

export interface LocaleInfo {
  /** name of the language in that language (for the language picker) */
  native: string;
  /** BCP 47 tag for `Intl` and speech synthesis */
  tag: string;
}

export const LOCALE_INFO: Record<Locale, LocaleInfo> = {
  en: { native: "English", tag: "en-US" },
  de: { native: "Deutsch", tag: "de-DE" },
  es: { native: "Español", tag: "es-ES" },
  fr: { native: "Français", tag: "fr-FR" },
  it: { native: "Italiano", tag: "it-IT" },
  pt: { native: "Português (Brasil)", tag: "pt-BR" },
  nl: { native: "Nederlands", tag: "nl-NL" },
  pl: { native: "Polski", tag: "pl-PL" },
  "zh-Hans": { native: "简体中文", tag: "zh-CN" },
  ja: { native: "日本語", tag: "ja-JP" },
};

export const isLocale = (x: unknown): x is Locale => typeof x === "string" && (LOCALES as readonly string[]).includes(x);

/** Map one BCP 47 tag (e.g. `de-AT`, `zh-TW`, `pt-PT`) to a supported locale, or null. */
export function matchLocale(tag: string): Locale | null {
  const t = tag.trim().replace(/_/g, "-").toLowerCase();
  if (!t) return null;
  const exact = LOCALES.find((l) => l.toLowerCase() === t);
  if (exact) return exact;
  const base = t.split("-")[0];
  // only Simplified Chinese is available; it is the closest match for every Chinese variant
  if (base === "zh") return "zh-Hans";
  return LOCALES.find((l) => l === base) ?? null;
}

/** First supported language from the browser's preference list, else English. */
export function detectLocale(languages: readonly string[] | undefined | null): Locale {
  for (const tag of languages ?? []) {
    const l = matchLocale(tag);
    if (l) return l;
  }
  return DEFAULT_LOCALE;
}

/** Does a speech-synthesis voice language (e.g. `en-GB`, `zh_CN`) belong to this locale? */
export function speechLangMatches(voiceLang: string | undefined, locale: Locale): boolean {
  if (!voiceLang) return false;
  return matchLocale(voiceLang) === locale;
}
