/** Canvas with its size in CSS pixels (like scene/force/pacer in the prototype). */
export interface CanvasView {
  cv: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  w: number;
  h: number;
  dpr: number;
}
export const makeView = (): CanvasView => ({ cv: null, ctx: null, w: 0, h: 0, dpr: 1 });

export function attach(o: CanvasView, cv: HTMLCanvasElement) {
  o.cv = cv; o.ctx = cv.getContext('2d');
}

/** Fit to the displayed size (sharp on Retina). Uses the layout size, not the on-screen box, so a canvas inside a
 *  CSS transform (the zooming focus view) is not sized to the transformed box. */
export function fit(o: CanvasView) {
  if (!o.cv || !o.ctx) return;
  const r = o.cv.getBoundingClientRect();
  o.dpr = window.devicePixelRatio || 1;
  o.w = Math.max(10, o.cv.clientWidth || r.width); o.h = Math.max(10, o.cv.clientHeight || r.height);
  o.cv.width = Math.round(o.w * o.dpr); o.cv.height = Math.round(o.h * o.dpr);
  o.ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
}
