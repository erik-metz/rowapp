/** Canvas mit Größe in CSS-Pixeln (wie scene/force/pacer im Prototyp). */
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

/** An die angezeigte Größe anpassen (Retina-scharf). */
export function fit(o: CanvasView) {
  if (!o.cv || !o.ctx) return;
  const r = o.cv.getBoundingClientRect();
  o.dpr = window.devicePixelRatio || 1;
  o.w = Math.max(10, r.width); o.h = Math.max(10, r.height);
  o.cv.width = Math.round(o.w * o.dpr); o.cv.height = Math.round(o.h * o.dpr);
  o.ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
}
