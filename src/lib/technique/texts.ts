/** Technique texts: types for the `technique` section of the locale files and the spoken sentences built from them. */
import type { CoachStyle } from '../coach/phrases';
import { drillById, type CheckKind, type DrillId } from './catalog';
import type { TechEvent, TechState } from './engine';

/** One-sentence explanation and one reminder sentence of a drill. */
export interface DrillCue { cue: string; remind: string }

/** Everything the coach says about drills in one style. */
export interface TechniqueVoice {
  cues: Record<DrillId, DrillCue>;
  /** jargon first: "Technique: pick drill. We build the stroke up …" */
  intro: (name: string, cue: string) => string;
  /** new to rowing: description first, the name after it */
  introNew: (name: string, cue: string) => string;
  /** stage of a sequence; `strokes` = 0: until the phase ends */
  stage: (n: number, name: string, strokes: number) => string;
  /** back to normal rowing */
  end: () => string;
  /** one feedback sentence after a measured drill: [criterion met, practise again] */
  feedback: Record<CheckKind, [string, string]>;
}
export interface TechniqueTexts {
  names: Record<DrillId, string>;
  friendly: TechniqueVoice;
  drill: TechniqueVoice;
}

const voiceFor = (t: TechniqueTexts, style: CoachStyle | undefined) => t[style || 'friendly'];

/** Spoken sentence for an engine event. */
export function eventSpeech(t: TechniqueTexts, style: CoachStyle | undefined, ev: TechEvent, descFirst: boolean): string {
  const v = voiceFor(t, style);
  switch (ev.type) {
    case 'start': return (descFirst ? v.introNew : v.intro)(t.names[ev.drill], v.cues[ev.drill].cue);
    case 'stage': return `${v.stage(ev.n, t.names[ev.drill], ev.strokes)} ${v.cues[ev.drill].cue}`;
    case 'remind': return v.cues[ev.drill].remind;
    case 'end': return v.end();
  }
}

/** Feedback sentence after a measured drill. */
export const feedbackSpeech = (t: TechniqueTexts, style: CoachStyle | undefined, kind: CheckKind, ok: boolean) =>
  voiceFor(t, style).feedback[kind][ok ? 0 : 1];

/** All drill sentences this workout can say (prefetched like the other announcements). */
export function techPrefetch(t: TechniqueTexts, style: CoachStyle | undefined, st: TechState): string[] {
  const out = new Set<string>();
  const say = (ev: TechEvent) => out.add(eventSpeech(t, style, ev, st.descFirst));
  st.slots.forEach((slot, i) => {
    const id = st.picks[i];
    if (!id) return;
    say({ type: 'start', drill: id });
    const f = drillById(id).format;
    const steps = slot.steps ?? ('steps' in f ? f.steps : null);
    if (steps) steps.forEach((s, k) => say({ type: 'stage', n: k + 1, drill: s.drill, strokes: s.strokes }));
    else say({ type: 'remind', drill: id });
    say({ type: 'end', drill: id });
    const check = drillById(id).check;
    if (check) for (const ok of [true, false]) out.add(feedbackSpeech(t, style, check.kind, ok));
  });
  return [...out];
}

/** Locale files write the cues as `[cue, reminder]` pairs. */
export const cueTable = (t: Record<DrillId, [string, string]>): Record<DrillId, DrillCue> =>
  Object.fromEntries(Object.entries(t).map(([k, [cue, remind]]) => [k, { cue, remind }])) as Record<DrillId, DrillCue>;
