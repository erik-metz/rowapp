/** Display texts for plans and segments in the active language. */
import type { Fmt } from '../format';
import type { Messages } from '../i18n/locales/en';
import { byRate, type Intensity, type Mode, type Segment } from './plan';

/** e.g. "Warm-up 2/3", "Sprint 1/4", "Step 7"; steady rowing by its rate: "20 strokes/min". */
export const segLabel = (s: Pick<Segment, 'name' | 'part' | 'parts' | 'n' | 'spm'>, m: Messages) =>
  byRate(s) ? m.game.strokeRate(s.spm) : m.segName[s.name] + (s.parts ? ` ${s.part}/${s.parts}` : s.n != null ? ` ${s.n}` : '');

/** e.g. "30 min · Moderate", "2,000 m · Hard", "Fitness test". */
export const planLabel = (mode: Mode, amount: number, int: Intensity, m: Messages, fmt: Fmt) =>
  mode === 'test' ? m.planLabel.test : `${mode === 'time' ? m.planLabel.minutes(amount) : fmt.dist(amount)} · ${m.intensity[int].name}`;

/** Label of a stored workout in the active language, derived from its key (`time|30|mod`, `test`);
 *  falls back to the label saved with it (older entries, unknown keys). */
export function runLabel(run: { key: string; label: string }, m: Messages, fmt: Fmt): string {
  if (run.key === 'test') return planLabel('test', 0, 'mod', m, fmt);
  const [mode, amount, int, ...flags] = run.key.split('|');
  if ((mode === 'time' || mode === 'dist') && Number(amount) > 0 && (int === 'easy' || int === 'mod' || int === 'hard')) {
    return planLabel(mode, Number(amount), int, m, fmt) + (flags.includes('tech') ? m.technique.ui.historySuffix : '');
  }
  return run.label;
}
