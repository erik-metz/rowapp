"use client";
/** Shared plumbing of the new training view (Plan 5): one `Frame` per animation frame, painters that write to their
 *  canvas or DOM, and a canvas hook that refits on resize. React renders each component once; nothing re-renders
 *  at 60 fps. */
import { useEffect, useRef } from "react";
import type { Fmt } from "@/lib/format";
import type { Messages } from "@/lib/i18n";
import type { GameState } from "@/lib/training/game";
import type { ActiveDrill } from "@/lib/technique/engine";
import { fit, makeView, type CanvasView } from "@/lib/ui/canvas";
import type { SegmentInfo } from "@/lib/ui/viewModel";

export interface Frame {
  s: GameState;
  m: Messages;
  fmt: Fmt;
  /** performance.now() */
  t: number;
  /** font scale (viewport × distance mode) */
  scale: number;
  /** plan time */
  pt: number;
  info: SegmentInfo;
  /** current target; `power: false` = the drill has no power target */
  tg: { watt: number; spm: number; power: boolean };
  drill: ActiveDrill | null;
  /** strokes recently (otherwise power/rate count as 0) */
  rowing: boolean;
  power: number;
  spm: number;
  /** changes once per stroke: the key for `StrokeLatch` */
  stroke: number;
}

export type Painter = (f: Frame) => void;
export type Register = (p: Painter) => () => void;

/** Write text only when it changed (no layout work per frame). */
export const setText = (el: HTMLElement | null, text: string) => { if (el && el.textContent !== text) el.textContent = text; };

/** Canvas bound to a ref, refitted whenever its box changes size. `view.current.dirty` is set after every refit. */
export function useCanvas<V extends CanvasView = CanvasView>(init?: () => V) {
  const ref = useRef<HTMLCanvasElement>(null);
  // a mutable object that lives as long as the component (drawn into from the frame loop, never rendered)
  const view = useRef<V & { dirty: boolean }>(Object.assign(init ? init() : (makeView() as V), { dirty: true }));
  useEffect(() => {
    const v = view.current, cv = ref.current;
    if (!cv) return;
    v.cv = cv; v.ctx = cv.getContext("2d");
    fit(v); v.dirty = true;
    const ro = new ResizeObserver(() => { fit(v); v.dirty = true; });
    ro.observe(cv);
    return () => ro.disconnect();
  }, []);
  return { ref, view };
}
