/** Style rules of the new training view (Plan 5, "readable from 3 m away"): type sizes, scale and colors.
 *  One source of truth for CSS (custom properties set from `cssVars`) and the canvases (`px`). The rules are
 *  checked in tests/trainingView.test.ts. */

/** Smallest font size anywhere in the workout display, in CSS px at the reference size. */
export const MIN_PX = 24;
/** A label is at least this fraction of the number it describes. */
export const LABEL_RATIO = 0.45;
/** Reference viewport: 16:9 landscape (portrait uses it turned by 90°). */
export const REF = { w: 1280, h: 720 } as const;

/** Font sizes in CSS px at scale 1 (a 1280 × 720 viewport, distance mode "normal"). */
export const TYPE = {
  /** gap to the coach boat ("+12 m") */
  gap: 80,
  gapLabel: 36,
  /** value inside a gauge (watts, stroke rate) */
  gauge: 64,
  gaugeLabel: 30,
  /** small time/distance and heart-rate tiles */
  tile: 56,
  tileLabel: 26,
  /** segment bar: name and the text next to it */
  segment: 40,
  segmentText: 28,
  /** pacer word (DRIVE / recover) */
  pacer: 56,
  /** technique drill card */
  drill: 44,
  drillText: 28,
  /** force: technique score and the legs/back/arms fields */
  force: 48,
  forceLabel: 26,
  /** boat names in the race */
  boat: 26,
  /** banner over the race (sprint, drill done, overtaken …) */
  banner: 44,
  /** score in the race corner */
  score: 40,
  scoreLabel: 24,
  /** paused / waiting overlay */
  overlay: 56,
  overlayText: 28,
  /** simulation box and the hover controls */
  control: 24,
} as const;
export type TypeRole = keyof typeof TYPE;

/** Number → its label. Each label must be ≥ LABEL_RATIO × the number. */
export const LABEL_PAIRS: [TypeRole, TypeRole][] = [
  ['gap', 'gapLabel'],
  ['gauge', 'gaugeLabel'],
  ['tile', 'tileLabel'],
  ['segment', 'segmentText'],
  ['drill', 'drillText'],
  ['force', 'forceLabel'],
  ['score', 'scoreLabel'],
  ['overlay', 'overlayText'],
];

/** Distance mode: scales every font (and the elements sized from them). */
export type ViewDistance = 'normal' | 'tv';
export const VIEW_DISTANCES: ViewDistance[] = ['normal', 'tv'];
export const DISTANCE_SCALE: Record<ViewDistance, number> = { normal: 1, tv: 1.35 };
export type TrainingView = 'classic' | 'new';
export const TRAINING_VIEWS: TrainingView[] = ['classic', 'new'];
/** The new view (Plan 5) is the default since it was approved; an explicit "classic" choice is kept. */
export const DEFAULT_TRAINING_VIEW: TrainingView = 'new';
export const trainingViewOf = (s: { trainingView?: TrainingView }): TrainingView => s.trainingView ?? DEFAULT_TRAINING_VIEW;

/** Scale factor for a viewport: grows with the screen (a TV at 1920 × 1080 gets 1.5), never shrinks below 1,
 *  so nothing falls under MIN_PX; the distance mode multiplies on top. */
export function viewScale(w: number, h: number, distance: ViewDistance = 'normal'): number {
  const portrait = h > w;
  const rw = portrait ? REF.h : REF.w, rh = portrait ? REF.w : REF.h;
  const fitScale = Math.min(w / rw, h / rh);
  return Math.max(1, Number.isFinite(fitScale) ? fitScale : 1) * DISTANCE_SCALE[distance];
}

/** Font size of a role at a scale, in CSS px. */
export const px = (role: TypeRole, scale = 1) => Math.round(TYPE[role] * scale);

/** CSS custom properties for a scale (`--fs-<role>`, plus `--vs` for spacing). */
export function cssVars(scale: number): Record<string, string> {
  const vars: Record<string, string> = { '--vs': String(scale) };
  for (const k of Object.keys(TYPE) as TypeRole[]) vars[`--fs-${k}`] = `${px(k, scale)}px`;
  return vars;
}

/** One color = one meaning (Plan 5, principle 3). Everything else is neutral (white / grey). */
export const COLORS = {
  /** on target */
  ok: '#35d07f',
  /** below or above the target */
  off: '#ffb020',
  /** recovery phase */
  recovery: '#4a8cff',
  /** coach boat and ghost boat */
  coach: '#b38cff',
  /** neutral: own boat, active body part, values without a target */
  fg: '#eef3f8',
  muted: '#8ea2b8',
  dim: '#3a4d63',
} as const;
export type Tone = 'ok' | 'off' | 'neutral';
export const toneColor = (t: Tone) => (t === 'ok' ? COLORS.ok : t === 'off' ? COLORS.off : COLORS.fg);
