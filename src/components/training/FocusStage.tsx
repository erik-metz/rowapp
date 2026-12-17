"use client";
/** Focus view: during warm-up, cool-down and technique drills only the rowing figure is shown, large. Watts, stroke
 *  rate, force curve and the boats are not what these phases are about. The stage zooms in from the small pacer
 *  and back out (CSS transition on `#game-new.focus`). */
import PacerFigure from "./PacerFigure";
import StageOverlay from "./StageOverlay";
import type { Register } from "./frame";

export default function FocusStage({ register }: { register: Register }) {
  return (
    <div className="nv-focus">
      <PacerFigure register={register} className="nv-pacer-big" />
      <StageOverlay register={register} />
    </div>
  );
}
