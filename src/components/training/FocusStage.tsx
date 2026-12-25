"use client";
/** Focus view: during warm-up, cool-down and technique drills the rowing figure is shown large. Watts, force curve
 *  and the boats are not what these phases are about; the stroke rate is (a calm 16–18 in the warm-up), so it stays
 *  beside the figure, and in the cool-down the heart rate too (coming down is the point there). The stage zooms in
 *  from the small pacer and back out (CSS transition on `#game-new.focus`). */
import { useCallback, useEffect, useRef } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import Gauge from "./Gauge";
import HeartRing from "./HeartRing";
import PacerFigure from "./PacerFigure";
import StageOverlay from "./StageOverlay";
import type { Register } from "./frame";

export default function FocusStage({ register }: { register: Register }) {
  const { m } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  // the segment kind as an attribute: CSS shows the heart rate in the whole cool-down, also during its reverse drill
  useEffect(() => register((f) => {
    const el = root.current, kind = f.drill && f.info.seg.kind !== "cool" ? "drill" : f.info.seg.kind;
    if (el && el.dataset.kind !== kind) el.dataset.kind = kind;
  }), [register]);
  const noop = useCallback(() => {}, []);
  return (
    <div className="nv-focus" ref={root}>
      <PacerFigure register={register} className="nv-pacer-big" />
      <div className="nv-focus-side">
        <Gauge kind="rate" label={m.view.rate} register={register} />
        <HeartRing register={register} onShow={noop} />
      </div>
      <StageOverlay register={register} />
    </div>
  );
}
