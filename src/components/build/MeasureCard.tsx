"use client";
/** Before printing: does the machine already have magnets, where the ring goes (flywheel side, behind the freewheel)
 *  and how to measure the shaft. The sketch carries numbers only; the labels are in the legend below, so they stay
 *  readable at phone width and are translated. */
import { useI18n } from "@/lib/i18n/useI18n";

/** Machines whose sensor and magnets are built in, as reported by owners (Open Rowing Monitor / ESP Rowing Monitor). */
const KNOWN: [string, number][] = [
  ["Concept2 RowErg (Model D / E)", 6],
  ["Concept2 Model B / C", 3],
  ["Xebex Air Rower 2.0", 6],
  ["Merach R28", 3],
  ["Sportstech WRX700", 1],
  ["WaterRower A1", 6],
];

export default function MeasureCard() {
  const { m } = useI18n();
  const B = m.build;
  return (
    <div className="card" id="bd-measure">
      <h2>{B.measure}</h2>
      <ol className="bd-list">{B.measureSteps.map((s) => <li key={s}>{s}</li>)}</ol>

      <figure className="bd-sketch">
        <Sketch label={B.sketchTitle} />
        <figcaption>
          <ol className="bd-legend">
            {B.sketchLegend.map((s, i) => <li key={s} data-tone={i === 2 ? "ok" : undefined}><span className="bd-mark">{i + 1}</span>{s}</li>)}
            <li data-tone="off"><span className="bd-mark">✕</span>{B.sketchNot}</li>
          </ol>
        </figcaption>
      </figure>

      <h3 className="bd-h3">{B.known}</h3>
      <table className="bd-table">
        <thead><tr><th>{B.knownMachine}</th><th>{B.knownMagnets}</th></tr></thead>
        <tbody>{KNOWN.map(([n, k]) => <tr key={n}><td>{n}</td><td>{k}</td></tr>)}</tbody>
      </table>
      <p className="muted bd-note">{B.knownNote}</p>
    </div>
  );
}

/** Side view of the drive: strap pulley with freewheel on the left, flywheel (water tank or magnet brake) on the
 *  right, the ring between freewheel and flywheel. */
function Sketch({ label }: { label: string }) {
  const mark = (x: number, y: number, t: string, tone?: string) => (
    <g className="bd-sk-mark" data-tone={tone}>
      <circle cx={x} cy={y} r={13} />
      <text x={x} y={y + 5} textAnchor="middle">{t}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 600 230" role="img" aria-label={label} className="bd-sk">
      {/* shaft */}
      <rect x={30} y={108} width={520} height={14} rx={3} className="bd-sk-shaft" />
      {/* strap pulley and strap */}
      <rect x={95} y={62} width={26} height={106} rx={6} className="bd-sk-part" />
      <path d="M 108 168 L 40 222" className="bd-sk-strap" />
      {/* freewheel */}
      <rect x={140} y={92} width={34} height={46} rx={4} className="bd-sk-free" />
      {/* the ring */}
      <rect x={300} y={88} width={30} height={54} rx={4} className="bd-sk-ring" />
      {/* flywheel: water tank / magnet brake */}
      <rect x={410} y={28} width={120} height={174} rx={22} className="bd-sk-part" />
      {/* wrong place */}
      <g className="bd-sk-no"><path d="M 50 70 l 24 24 M 74 70 l -24 24" /></g>
      {mark(108, 40, "1")}
      {mark(157, 70, "2")}
      {mark(315, 66, "3", "ok")}
      {mark(470, 115, "4")}
    </svg>
  );
}
