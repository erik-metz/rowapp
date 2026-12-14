/** Kleine Hilfen, unverändert aus dem Prototyp (prototype/app.js). */
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const now = () => performance.now();

/** Bootsgeschwindigkeit aus Leistung (Concept2-Formel, wie im ESP Rowing Monitor: P = 2.8 · v³). */
export const speedFromPower = (p: number) => (p > 0 ? Math.cbrt(p / 2.8) : 0);

export function fmtTime(s: number): string {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}
export const fmtPace = (p: number) => (p > 0 ? fmtTime(500 / speedFromPower(p)) : '–');
export const fmtDist = (m: number) => (m >= 10000 ? (m / 1000).toFixed(2) + ' km' : Math.floor(m) + ' m');
/** kcal pro Stunde nach Concept2 (4 · W · 0,8604 + 300). */
export const kcalPerHour = (p: number) => 4 * p * 0.8604 + 300;

/** Wert einer CSS-Variable (nur im Browser). */
export const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
