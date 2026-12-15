"use client";
/** One chart for a workout: watts, stroke rate, heart rate and technique as stacked lanes on one time axis (no shared
 *  y-axis – the four measures have different units). The workout's segments are tinted in the background; hovering
 *  shows a line across all lanes with every value at that moment. */
import { useMemo, useRef, useState } from "react";
import { fmtTime } from "@/lib/format";

export interface Lane {
  label: string; unit: string; color: string; ys: number[]; digits?: number;
  /** draw the line as a rolling average over this many strokes (the hover still shows each stroke) */
  smooth?: number;
}
export interface Band { kind: string; start: number; end: number }

/** viewBox units; vertically 1 unit = 1 px (the svg gets the height H). Each lane: title strip, then the plot. */
const W = 1000, TITLE_H = 24, PLOT_H = 78, LANE_H = TITLE_H + PLOT_H, GAP = 10, AXIS_H = 26, PAD = 4;

/** Lowest and highest value of a lane; values ≤ 0 count as missing. */
function range(ys: number[]): [number, number] | null {
  const v = ys.filter((y) => y > 0);
  if (v.length < 2) return null;
  const lo = Math.min(...v), hi = Math.max(...v);
  return hi - lo < 1 ? [lo - 1, hi + 1] : [lo, hi];
}

/** Rolling average over `n` values (missing values skipped, stay missing). */
function rolling(ys: number[], n: number): number[] {
  if (n <= 1) return ys;
  return ys.map((y, i) => {
    if (!(y > 0)) return 0;
    let s = 0, c = 0;
    for (let k = Math.max(0, i - n + 1); k <= i; k++) if (ys[k] > 0) { s += ys[k]; c++; }
    return c ? s / c : 0;
  });
}

/** Path with gaps where values are missing. */
function path(xs: number[], ys: number[], x: (t: number) => number, y: (v: number) => number): string {
  let d = "", open = false;
  for (let i = 0; i < xs.length; i++) {
    if (!(ys[i] > 0)) { open = false; continue; }
    d += `${open ? "L" : "M"}${x(xs[i]).toFixed(1)},${y(ys[i]).toFixed(1)}`;
    open = true;
  }
  return d;
}

export default function StrokeChart({ xs, lanes, bands }: { xs: number[]; lanes: Lane[]; bands: Band[] }) {
  const shown = useMemo(() => lanes.map((l) => { const line = rolling(l.ys, l.smooth ?? 1); return { ...l, line, r: range(line) }; }).filter((l) => l.r), [lanes]);
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  if (xs.length < 2 || !shown.length) return null;
  const t0 = xs[0], t1 = xs[xs.length - 1] || 1;
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W;
  const H = shown.length * (LANE_H + GAP) + AXIS_H;
  const top = (i: number) => i * (LANE_H + GAP);
  // time ticks every 1, 2, 5, 10 … minutes, about six of them
  const span = (t1 - t0) / 60, step = [1, 2, 5, 10, 15, 30, 60].find((s) => span / s <= 7) ?? 120;
  const ticks: number[] = [];
  for (let mnt = Math.ceil(t0 / 60 / step) * step; mnt * 60 <= t1; mnt += step) ticks.push(mnt * 60);

  const onMove = (e: React.PointerEvent) => {
    const el = box.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const t = t0 + ((e.clientX - r.left) / r.width) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - t) < Math.abs(xs[best] - t)) best = i;
    setHover(best);
  };
  const hx = hover != null ? x(xs[hover]) : null;

  return (
    <div className="sc" ref={box} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: H }} role="img" aria-label={shown.map((l) => l.label).join(", ")}>
        {bands.map((b, i) => (
          <rect key={i} x={x(b.start)} y={0} width={Math.max(0, x(b.end) - x(b.start))} height={H - AXIS_H}
            fill={`var(--${b.kind === "work" || b.kind === "step" ? "sprint" : b.kind}, var(--panel2))`} opacity={0.07} />
        ))}
        {shown.map((l, i) => {
          const [lo, hi] = l.r!, y0 = top(i) + TITLE_H;
          const y = (v: number) => y0 + PAD + (1 - (v - lo) / (hi - lo)) * (PLOT_H - 2 * PAD);
          return (
            <g key={l.label}>
              <line x1={0} x2={W} y1={y0 + PLOT_H} y2={y0 + PLOT_H} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
              <path d={path(xs, l.line, x, y)} fill="none" stroke={l.color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </g>
          );
        })}
        {ticks.map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={H - AXIS_H} y2={H - AXIS_H + 5} stroke="var(--muted)" vectorEffect="non-scaling-stroke" />)}
        {hx != null && <line x1={hx} x2={hx} y1={0} y2={H - AXIS_H} stroke="var(--fg)" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* lane titles and ranges as HTML, so they stay sharp and readable at any width */}
      {shown.map((l, i) => (
        <div key={l.label} className="sc-lane" style={{ top: top(i) }}>
          <i style={{ background: l.color }} />{l.label}
          <span className="sc-range">{l.r![0].toFixed(l.digits ?? 0)} – {l.r![1].toFixed(l.digits ?? 0)} {l.unit}</span>
        </div>
      ))}
      {ticks.map((t) => <span key={t} className="sc-tick" style={{ left: `${(100 * x(t)) / W}%` }}>{fmtTime(t)}</span>)}
      {hover != null && (
        <div className="sc-tip" style={{ left: `${(100 * hx!) / W}%` }} data-side={hx! > W * 0.6 ? "left" : "right"}>
          <b>{fmtTime(xs[hover])}</b>
          {shown.map((l) => (
            <div key={l.label}><i style={{ background: l.color }} />{l.label}: <b>{l.ys[hover] > 0 ? `${l.ys[hover].toFixed(l.digits ?? 0)} ${l.unit}` : "–"}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}
