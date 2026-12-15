"use client";
/** Pacer (Plan 5): the figure rows at the target rate; only the word DRIVE / recover alternates, the body parts light
 *  up in the figure. This is the one element that moves continuously (the pacing animation). */
import { useEffect, useRef } from "react";
import { drillRange } from "@/lib/technique/engine";
import { metro } from "@/lib/session";
import { drawPacerFigure, pacerWord } from "@/lib/ui/pacerFigure";
import { setText, useCanvas, type Register } from "./frame";

export default function PacerFigure({ register }: { register: Register }) {
  const { ref, view: canvas } = useCanvas();
  const word = useRef<HTMLDivElement>(null);

  useEffect(() => register((f) => {
    const view = canvas.current;
    const s = f.s;
    const ph = s.started && !s.paused ? metro.phase() : null;
    const p = ph ? ph.p : null;
    drawPacerFigure(view, p, drillRange(f.drill));
    view.dirty = false;
    const w = pacerWord(p);
    setText(word.current, w === "drive" ? f.m.view.drive : w === "recover" ? f.m.view.recover : "");
    if (word.current && word.current.dataset.phase !== (w ?? "")) word.current.dataset.phase = w ?? "";
  }), [register, canvas]);

  return (
    <div className="nv-panel nv-pacer">
      <div className="nv-pacer-word" ref={word} />
      <canvas ref={ref} />
    </div>
  );
}
