/** Small helpers, behaviour unchanged from the prototype (prototype/app.js); numbers and dates via `Intl`. */
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const now = () => performance.now();

/** Boat speed from power (Concept2 formula, as in ESP Rowing Monitor: P = 2.8 · v³). */
export const speedFromPower = (p: number) => (p > 0 ? Math.cbrt(p / 2.8) : 0);

/** Clock format h:mm:ss / m:ss (the same in every language). */
export function fmtTime(s: number): string {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
}
export const fmtPace = (p: number) => (p > 0 ? fmtTime(500 / speedFromPower(p)) : "–");

const numFormats = new Map<string, Intl.NumberFormat>();
/** Locale-aware number with a fixed number of decimals. */
export function fmtNum(v: number, digits = 0, tag = "en-US"): string {
  const key = tag + "|" + digits;
  let f = numFormats.get(key);
  if (!f) numFormats.set(key, (f = new Intl.NumberFormat(tag, { minimumFractionDigits: digits, maximumFractionDigits: digits })));
  return f.format(v);
}
/** Distance: metres below 10 km, otherwise km with two decimals. */
export const fmtDist = (m: number, tag = "en-US") => (m >= 10000 ? fmtNum(m / 1000, 2, tag) + " km" : fmtNum(Math.floor(m), 0, tag) + " m");

/** kcal per hour after Concept2 (4 · W · 0.8604 + 300). */
export const kcalPerHour = (p: number) => 4 * p * 0.8604 + 300;

/** Formatting helpers bound to one language (BCP 47 tag). */
export interface Fmt {
  tag: string;
  num(v: number, digits?: number): string;
  dist(m: number): string;
  /** short date, e.g. 14/12/2026 */
  date(iso: string): string;
  /** day and month plus time, e.g. 14/12 18:30 */
  dayTime(iso: string): string;
}
export function makeFmt(tag: string): Fmt {
  const date = new Intl.DateTimeFormat(tag, { year: "numeric", month: "2-digit", day: "2-digit" });
  const day = new Intl.DateTimeFormat(tag, { day: "2-digit", month: "2-digit" });
  const time = new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit" });
  return {
    tag,
    num: (v, digits = 0) => fmtNum(v, digits, tag),
    dist: (m) => fmtDist(m, tag),
    date: (iso) => date.format(new Date(iso)),
    dayTime: (iso) => day.format(new Date(iso)) + " " + time.format(new Date(iso)),
  };
}

/** Value of a CSS variable (browser only). */
export const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
