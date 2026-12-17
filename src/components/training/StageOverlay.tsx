"use client";
/** Banner and the waiting/paused overlay on top of the main stage (the race, or the figure in the focus view). */
import { useEffect, useRef } from "react";
import { now } from "@/lib/format";
import { useI18n } from "@/lib/i18n/useI18n";
import { setText, type Register } from "./frame";

export default function StageOverlay({ register }: { register: Register }) {
  const { m } = useI18n();
  const T = m.training;
  const banner = useRef<HTMLDivElement>(null);
  const paused = useRef<HTMLDivElement>(null);
  const pausedTitle = useRef<HTMLDivElement>(null);
  const pausedHint = useRef<HTMLDivElement>(null);

  useEffect(() => register((f) => {
    const s = f.s, m = f.m;
    const b = banner.current;
    if (b) {
      setText(b, s.banner.text);
      const vis = now() < s.banner.until && !!s.banner.text ? "1" : "0";
      if (b.style.opacity !== vis) b.style.opacity = vis;
    }
    // waiting for the first stroke / paused
    const p = paused.current;
    if (p) {
      const show = !s.started || s.paused;
      p.classList.toggle("hidden", !show);
      setText(pausedTitle.current, s.started ? m.training.paused : m.training.waitTitle);
      setText(pausedHint.current, s.started ? m.training.pausedHint : m.training.waitHint);
    }
  }), [register]);

  return (
    <>
      <div className="nv-banner" ref={banner} style={{ opacity: 0 }} />
      <div className="nv-paused" ref={paused}>
        <div ref={pausedTitle}>{T.waitTitle}</div>
        <div className="nv-paused-hint" ref={pausedHint}>{T.waitHint}</div>
      </div>
    </>
  );
}
