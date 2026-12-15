/** Small SVG line chart (one series over time) with min/max labels. */
export default function LineChart({ xs, ys, color, label, digits = 0 }: { xs: number[]; ys: number[]; color: string; label: string; digits?: number }) {
  const pts: [number, number][] = [];
  const step = Math.max(1, Math.ceil(xs.length / 600));
  for (let i = 0; i < xs.length; i += step) if (Number.isFinite(ys[i]) && ys[i] > 0) pts.push([xs[i], ys[i]]);
  if (pts.length < 2) return null;
  const x0 = pts[0][0], x1 = pts[pts.length - 1][0] || 1;
  const vals = pts.map((p) => p[1]);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const span = hi - lo || 1;
  const W = 1000, H = 200;
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${(((x - x0) / (x1 - x0 || 1)) * W).toFixed(1)},${(H - 8 - ((y - lo) / span) * (H - 16)).toFixed(1)}`).join(" ");
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return (
    <figure style={{ margin: 0 }}>
      <figcaption className="muted" style={{ fontSize: 14, display: "flex", justifyContent: "space-between" }}>
        <span>{label}</span><span>{lo.toFixed(digits)} – {hi.toFixed(digits)} · Ø {avg.toFixed(digits)}</span>
      </figcaption>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
        <path d={d} fill="none" stroke={color} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  );
}
