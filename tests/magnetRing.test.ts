import { readFileSync } from "node:fs";
import Module from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildHalf, layout, MIN_WALL, problems, stlName, toStl, WP1000, type RingParams } from "@/lib/hardware/magnetRing";

type Top = Awaited<ReturnType<typeof Module>>;
let M: Top;
beforeAll(async () => { M = await Module(); M.setup(); });

/** Volume of a binary STL (divergence theorem). */
function stlVolume(buf: ArrayBuffer): number {
  const dv = new DataView(buf);
  const n = dv.getUint32(80, true);
  let v = 0;
  for (let t = 0; t < n; t++) {
    const o = 84 + 50 * t + 12;
    const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => dv.getFloat32(o + 12 * k + 4 * c, true)));
    v += (p[0][0] * (p[1][1] * p[2][2] - p[1][2] * p[2][1]) - p[0][1] * (p[1][0] * p[2][2] - p[1][2] * p[2][0])
      + p[0][2] * (p[1][0] * p[2][1] - p[1][1] * p[2][0])) / 6;
  }
  return v;
}

describe("magnet ring", () => {
  it("reproduces the printed WP1000 ring", () => {
    const l = layout(WP1000);
    expect(2 * l.outer).toBeCloseTo(61.2, 1);
    expect(l.height).toBeCloseTo(11.4, 5);
    expect(l.angles).toEqual([39, 99, 159]);
    expect(l.grub).toBe(69);
    expect(l.screwX).toBeCloseTo(16.5, 5);
    expect(l.wall).toBeGreaterThanOrEqual(MIN_WALL);
    expect(problems(WP1000)).toEqual([]);

    const half = buildHalf(M, WP1000);
    expect(half.status()).toBe("NoError");
    const bb = half.boundingBox();
    expect(bb.min[2]).toBeCloseTo(0, 5);
    expect(bb.max[2]).toBeCloseTo(11.4, 5);
    const orig = readFileSync("hardware/magnet-ring/wp1000-half-print-2x.stl");
    const ref = stlVolume(orig.buffer.slice(orig.byteOffset, orig.byteOffset + orig.byteLength));
    expect(Math.abs(half.volume() - ref) / ref).toBeLessThan(0.01);
    // the exported STL has the same volume
    expect(stlVolume(toStl(half)) / half.volume()).toBeCloseTo(1, 4);
    half.delete();
  });

  it.each<[string, Partial<RingParams>]>([
    ["thin shaft", { shaft: 12 }],
    ["thick shaft", { shaft: 40 }],
    ["small magnets", { magnetD: 6, magnetT: 3 }],
    ["four magnets", { count: 4 }],
    ["eight magnets", { count: 8 }],
    ["eight big magnets", { count: 8, magnetD: 20, magnetT: 10 }],
    ["inch shaft", { shaft: 25.4, magnetD: 6.35, magnetT: 3.175 }],
  ])("builds a sound part: %s", (_, patch) => {
    const p = { ...WP1000, ...patch };
    expect(problems(p)).toEqual([]);
    const half = buildHalf(M, p);
    expect(half.status()).toBe("NoError");
    expect(half.volume()).toBeGreaterThan(0);
    // one connected solid
    const parts = half.decompose();
    expect(parts.length).toBe(1);
    parts.forEach((x) => x.delete());
    half.delete();
  });

  it("grows the ring when the magnets do not fit at the usual radius", () => {
    const l = layout({ ...WP1000, count: 8 });
    expect(l.wall).toBeGreaterThanOrEqual(MIN_WALL);
    expect(l.outer).toBeGreaterThan(layout(WP1000).outer);
    expect(problems({ ...WP1000, count: 8, magnetD: 20 })).toEqual([]);
  });

  it("flags values out of range", () => {
    expect(problems({ ...WP1000, shaft: 2 })).toEqual(["range"]);
    expect(problems({ ...WP1000, count: 5 })).toEqual(["range"]);
  });

  it("names the file after the sizes", () => {
    expect(stlName(WP1000)).toBe("magnet-ring-26mm-6x10x5-print-2x.stl");
    expect(stlName({ ...WP1000, shaft: 25.4, magnetD: 6.35 })).toBe("magnet-ring-25_4mm-6x6_4x5-print-2x.stl");
  });
});
