/** Split magnet ring for the flywheel shaft: two identical halves (print one file twice) clamped with two M3 screws,
 *  centred by a tongue and groove, held against turning by an M3 grub screw. Disc magnets stand upright in pockets
 *  that are open at the top, flat side facing out towards the Hall sensor at the circumference.
 *
 *  Port of hardware/magnet-ring/magnet_ring.py (build123d), the ring printed for the Christopeit WP1000. The defaults
 *  reproduce that ring exactly; the screw, tongue and pocket positions follow the bore and the magnet size.
 *  All lengths in mm. The half lies on the print bed (z = 0 … height), in y > gap/2; the other half is the same part
 *  turned by 180° about z. */
import type { ManifoldToplevel, Manifold, Vec2 } from "manifold-3d";

export interface RingParams {
  /** shaft diameter */
  shaft: number;
  /** extra bore diameter */
  clearance: number;
  /** disc magnet diameter and thickness */
  magnetD: number;
  magnetT: number;
  /** magnets in the whole ring: even, half of them in each half */
  count: number;
}

/** The ring on the Christopeit WP1000 (26 mm shaft, six 10 × 5 mm magnets). */
export const WP1000: RingParams = { shaft: 26, clearance: 0.2, magnetD: 10, magnetT: 5, count: 6 };

export const LIMITS = {
  shaft: [8, 60], clearance: [0, 1], magnetD: [3, 20], magnetT: [1, 10], count: [4, 6, 8],
} as const;

const FLOOR = 0.8;        // material under the magnets
const TOP = 0.6;          // extra height above the magnets
const POCKET = 0.3;       // pocket allowance on the magnet size
const SKIN = 0.85;        // plastic in front of the magnets (towards the sensor)
const GAP = 1.0;          // air between the halves, so the screws pull them onto the shaft
const BOLT_R = 1.7;       // M3 clearance hole
const HEAD_R = 3.1;       // M3 screw head counterbore
const GRUB_HEAD_R = 3.2;
const SEAT = 7.5;         // clamp screw head seat, from the parting plane
const NUT_W = 5.75, NUT_T = 2.7;  // M3 nut: across flats, thickness
const NUT_Y = 4;          // clamp nut slot, from the parting plane
const BOLT_LEN = 13;      // clamp screw hole on the nut side
/** smallest acceptable plastic between a pocket and a screw, nut, tongue, the parting plane or the next pocket */
export const MIN_WALL = 0.8;

export interface RingLayout {
  params: RingParams;
  bore: number;            // bore radius
  outer: number;           // outer radius
  height: number;
  pocketIn: number;        // inner face of the pockets (radius)
  pocketW: number;         // pocket width (tangential) and depth (radial)
  pocketT: number;
  angles: number[];        // pocket centres in this half (degrees)
  grub: number;            // grub screw angle (degrees)
  screwX: number;          // clamp screws, distance from the centre
  tongueX: number;
  /** thinnest wall between a pocket and anything else */
  wall: number;
  /** magnet centre distance from the shaft axis (for the sensor position) */
  magnetR: number;
  /** magnet centre height above the bed (the sensor should sit at this height) */
  magnetZ: number;
  /** grub screw length that reaches the shaft */
  grubLen: number;
  /** the pockets had to move outwards (bigger ring than the screws need) */
  grown: boolean;
}

type Poly = Vec2[];

const rad = (a: number) => (a * Math.PI) / 180;
const rot = ([x, y]: Vec2, a: number): Vec2 => [x * Math.cos(rad(a)) - y * Math.sin(rad(a)), x * Math.sin(rad(a)) + y * Math.cos(rad(a))];
const rect = (x0: number, x1: number, y0: number, y1: number): Poly => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function inside(p: Vec2, poly: Poly): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Distance between two convex polygons in plan view (0 when they overlap). */
export function polyDist(a: Poly, b: Poly): number {
  if (a.some((p) => inside(p, b)) || b.some((p) => inside(p, a))) return 0;
  let d = Infinity;
  for (const [P, Q] of [[a, b], [b, a]]) {
    for (const p of P) for (let i = 0; i < Q.length; i++) d = Math.min(d, segDist(p, Q[i], Q[(i + 1) % Q.length]));
  }
  return d;
}

/** Sizes and positions derived from the parameters (no geometry kernel needed). */
function base(p: RingParams, grow = 0) {
  const bore = (p.shaft + p.clearance) / 2;
  const pocketW = p.magnetD + POCKET, pocketT = p.magnetT + POCKET;
  const screwX = bore + 3.4;
  const pocketIn = screwX + 7.5 + grow;
  const outer = Math.hypot(pocketIn + pocketT, pocketW / 2) + SKIN;
  const height = FLOOR + p.magnetD + TOP;
  return { bore, pocketW, pocketT, screwX, pocketIn, outer, height, tongueX: pocketIn + 0.5, step: 360 / p.count };
}

/** Plan-view outline of a pocket at angle a. */
const pocketPoly = (b: ReturnType<typeof base>, a: number): Poly =>
  rect(b.pocketIn, b.pocketIn + b.pocketT, -b.pocketW / 2, b.pocketW / 2).map((q) => rot(q, a));

/** Everything a pocket must keep clear of, in plan view, for pockets starting at angle a0. */
function wallFor(b: ReturnType<typeof base>, angles: number[], grub: number): number {
  const keep: Poly[] = [
    rect(-b.outer - 1, b.outer + 1, -b.outer - 1, GAP / 2),                        // parting plane
    rect(b.screwX - BOLT_R, b.screwX + BOLT_R, 0, BOLT_LEN),                       // clamp screw, nut side
    rect(b.screwX - NUT_W / 2, b.screwX + NUT_W / 2, NUT_Y, NUT_Y + NUT_T),        // nut
    rect(-b.screwX - HEAD_R, -b.screwX + HEAD_R, 0, b.outer + 1),                  // screw head side (open to the outside)
    rect(b.tongueX - 2.7, b.tongueX + 2.7, 0, 4.8),                                 // groove
    rect(b.pocketIn - 1.5, b.outer + 1, -GRUB_HEAD_R, GRUB_HEAD_R).map((q) => rot(q, grub)), // grub screw head
    rect(b.bore, b.outer, -BOLT_R, BOLT_R).map((q) => rot(q, grub)),
  ];
  const pockets = angles.map((a) => pocketPoly(b, a));
  let wall = Infinity;
  for (const pk of pockets) for (const k of keep) wall = Math.min(wall, polyDist(pk, k));
  for (let i = 1; i < pockets.length; i++) wall = Math.min(wall, polyDist(pockets[i - 1], pockets[i]));
  // the pockets of the other half: the last pocket here and the first one there are neighbours across the plane
  const mirrored = (a: number) => pocketPoly(b, a + 180);
  wall = Math.min(wall, polyDist(pockets[pockets.length - 1], mirrored(angles[0])));
  return wall;
}

/** Positions of the pockets and the grub screw. The original ring starts its pockets 0.65 of a step past the parting
 *  plane (39° for six magnets), so the grub screw sits between the first two. If that leaves too little wall for
 *  other sizes, other start angles are tried, and if none fits, the pockets move outwards (the ring grows) until
 *  they do. */
export function layout(p: RingParams): RingLayout {
  const k = p.count / 2;
  const place = (b: ReturnType<typeof base>, a0: number) => {
    const angles = Array.from({ length: k }, (_, i) => a0 + i * b.step);
    const grub = a0 + b.step / 2;
    return { b, angles, grub, wall: wallFor(b, angles, grub) };
  };
  let best!: ReturnType<typeof place>;
  for (let grow = 0; grow <= 30; grow += 0.5) {
    const b = base(p, grow);
    const first = place(b, 0.65 * b.step);
    best = first;
    for (let a0 = 0.3 * b.step; first.wall < MIN_WALL && a0 <= 0.95 * b.step; a0 += 0.5) {
      const c = place(b, a0);
      if (c.wall > best.wall) best = c;
    }
    if (best.wall >= MIN_WALL) break;
  }
  const b = best.b;
  const seat = b.pocketIn - 1.5;
  return {
    params: p, bore: b.bore, outer: b.outer, height: b.height, pocketIn: b.pocketIn, pocketW: b.pocketW, pocketT: b.pocketT,
    angles: best.angles, grub: best.grub, screwX: b.screwX, tongueX: b.tongueX, wall: best.wall,
    magnetR: b.pocketIn + b.pocketT / 2, magnetZ: FLOOR + p.magnetD / 2, grubLen: grubScrew(seat - b.bore), grown: b.pocketIn > b.screwX + 7.5,
  };
}

/** Shortest standard M3 length that reaches the shaft from the head seat. */
function grubScrew(reach: number): number {
  return [6, 8, 10, 12, 16, 20, 25, 30].find((l) => l >= reach) ?? 30;
}

export type Problem = "wall" | "range";

/** What is wrong with the parameters, if anything. */
export function problems(p: RingParams, l = layout(p)): Problem[] {
  const out: Problem[] = [];
  const inRange = (v: number, [lo, hi]: readonly [number, number]) => Number.isFinite(v) && v >= lo && v <= hi;
  if (!inRange(p.shaft, LIMITS.shaft) || !inRange(p.clearance, LIMITS.clearance) || !inRange(p.magnetD, LIMITS.magnetD)
    || !inRange(p.magnetT, LIMITS.magnetT) || !(LIMITS.count as readonly number[]).includes(p.count)) out.push("range");
  else if (l.wall < MIN_WALL) out.push("wall");
  return out;
}

/** One half as a solid. The caller deletes the result. */
export function buildHalf(M: ManifoldToplevel, p: RingParams, l = layout(p)): Manifold {
  const { Manifold, CrossSection } = M;
  const segs = 96;
  const zc = l.height / 2;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
  const cylX = (r: number, x0: number, x1: number, z = zc) =>
    Manifold.cylinder(x1 - x0, r, r, 32, true).rotate([0, 90, 0]).translate([(x0 + x1) / 2, 0, z]);
  const cylY = (r: number, x: number, y0: number, y1: number, z = zc) =>
    Manifold.cylinder(y1 - y0, r, r, 32, true).rotate([90, 0, 0]).translate([x, (y0 + y1) / 2, z]);
  const wedge = (x: number, b0: number, b1: number, y0: number, y1: number, h: number) =>
    Manifold.extrude(new CrossSection([[x - b0 / 2, y0], [x + b0 / 2, y0], [x + b1 / 2, y1], [x - b1 / 2, y1]], "NonZero"), h);

  const add: Manifold[] = [];
  const cut: Manifold[] = [];
  let ring = Manifold.cylinder(l.height, l.outer, l.outer, segs * 2)
    .subtract(Manifold.cylinder(l.height + 2, l.bore, l.bore, segs * 2).translate([0, 0, -1]))
    .intersect(box(-l.outer - 1, l.outer + 1, GAP / 2, l.outer + 1, -1, l.height + 1));
  // magnet pockets, open at the top
  for (const a of l.angles) cut.push(box(l.pocketIn, l.pocketIn + l.pocketT, -l.pocketW / 2, l.pocketW / 2, FLOOR, l.height + 1).rotate([0, 0, a]));
  // right: nut and groove
  cut.push(cylY(BOLT_R, l.screwX, -1, BOLT_LEN));
  cut.push(box(l.screwX - NUT_W / 2, l.screwX + NUT_W / 2, NUT_Y, NUT_Y + NUT_T, zc - 3.35, l.height + 1));
  cut.push(wedge(l.tongueX, 5.4, 4.4, GAP / 2 - 0.01, 4.8, 5.8));
  // left: screw head and tongue
  cut.push(cylY(BOLT_R, -l.screwX, -1, SEAT + 1));
  cut.push(cylY(HEAD_R, -l.screwX, SEAT, l.outer + 10));
  add.push(wedge(-l.tongueX, 5.0, 4.0, GAP / 2 + 0.01, -4.0, 5.5));
  // grub screw onto the shaft: hole, nut slot from the top, head counterbore
  const g = [0, 0, l.grub] as [number, number, number];
  cut.push(cylX(BOLT_R, l.bore - 3, l.outer + 5).rotate(g));
  cut.push(cylX(GRUB_HEAD_R, l.pocketIn - 1.5, l.outer + 10).rotate(g));
  const nutR = l.bore + 2.7;
  cut.push(box(nutR, nutR + NUT_T, -NUT_W / 2, NUT_W / 2, zc - 3.35, l.height + 1).rotate(g));

  const holes = Manifold.union(cut);
  let out = ring.subtract(holes);
  for (const a of add) { const next = out.add(a); out.delete(); out = next; }
  ring.delete(); holes.delete();
  for (const m of [...cut, ...add]) m.delete();
  ring = out;
  return ring;
}

/** Binary STL of a solid (mm). */
export function toStl(m: Manifold, name = "magnet ring"): ArrayBuffer {
  const mesh = m.getMesh();
  const nTri = mesh.triVerts.length / 3, np = mesh.numProp, v = mesh.vertProperties;
  const buf = new ArrayBuffer(84 + 50 * nTri);
  const dv = new DataView(buf);
  const head = new TextEncoder().encode(name.slice(0, 79));
  new Uint8Array(buf, 0, 80).set(head);
  dv.setUint32(80, nTri, true);
  let o = 84;
  for (let t = 0; t < nTri; t++) {
    const p = [0, 1, 2].map((k) => { const i = mesh.triVerts[3 * t + k] * np; return [v[i], v[i + 1], v[i + 2]]; });
    const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
    const wx = p[2][0] - p[0][0], wy = p[2][1] - p[0][1], wz = p[2][2] - p[0][2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const len = Math.hypot(nx, ny, nz) || 1; nx /= len; ny /= len; nz /= len;
    for (const c of [nx, ny, nz, ...p[0], ...p[1], ...p[2]]) { dv.setFloat32(o, c, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return buf;
}

/** File name with the sizes, e.g. magnet-ring-26mm-6x10x5-print-2x.stl */
export function stlName(p: RingParams): string {
  const n = (x: number) => String(Math.round(x * 10) / 10).replace(".", "_");
  return `magnet-ring-${n(p.shaft)}mm-${p.count}x${n(p.magnetD)}x${n(p.magnetT)}-print-2x.stl`;
}
