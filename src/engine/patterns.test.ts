import { describe, expect, it } from "vitest";
import { countPieces } from "./count";
import { defaultTiles } from "./defaults";
import { area, bbox, intersect, rect } from "./geom";
import { layoutTiles } from "./layout";
import { diamondTiles } from "./layout/diamond";
import { herringboneTiles } from "./layout/herringbone";
import type { MultiPoly, Poly, Pt, TileSettings } from "./types";

const region: MultiPoly = [rect(0, 0, 300, 240)];
const box = bbox(region);
const center: Pt = [150, 120];
const total = (pieces: { area: number }[]) => pieces.reduce((s, p) => s + p.area, 0);
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const centroid = (p: Poly): Pt => {
  const r = p[0];
  return [r.reduce((s, q) => s + q[0], 0) / r.length, r.reduce((s, q) => s + q[1], 0) / r.length];
};
const tt = (a: number, b: number, pattern: TileSettings["pattern"], extra: Partial<TileSettings> = {}): TileSettings =>
  ({ ...defaultTiles("floor"), a, b, grout: 0, pattern, ...extra });
const disjoint = (a: ReturnType<typeof bbox>, b: ReturnType<typeof bbox>) =>
  a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY;
const overlapArea = (tiles: Poly[]) => {
  const boxes = tiles.map(bbox);
  let sum = 0;
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      if (disjoint(boxes[i], boxes[j])) continue;
      sum += intersect(tiles[i], tiles[j]).reduce((s, p) => s + area(p), 0);
    }
  }
  return sum;
};

describe("diamond", () => {
  it("30x30 from the center covers the region", () => {
    const { pieces } = countPieces(region, diamondTiles(box, 30, 30, 0, center), 900);
    expect(Math.abs(total(pieces) - 72000)).toBeLessThan(1);
    expect(pieces.length).toBeGreaterThanOrEqual(80);
  });
  it("tiles are squares turned 45 degrees with a vertex at the pivot", () => {
    const tiles = diamondTiles(box, 30, 30, 0, center);
    const t0 = tiles.find(t => t[0].some(p => dist(p, center) < 1e-6));
    expect(t0).toBeDefined();
    const r = t0![0];
    for (let i = 0; i < 4; i++) {
      const a = r[i], b = r[(i + 1) % 4];
      expect(dist(a, b)).toBeCloseTo(30, 6);
      expect(Math.abs(Math.abs(b[0] - a[0]) - Math.abs(b[1] - a[1]))).toBeLessThan(1e-6);
    }
  });
  it("rectangular tile with grout keeps its sides and leaves joints", () => {
    const tiles = diamondTiles(box, 20, 40, 0.3, [0, 0]);
    const r = tiles[0][0];
    expect(dist(r[0], r[1])).toBeCloseTo(20, 6);
    expect(dist(r[1], r[2])).toBeCloseTo(40, 6);
    expect(overlapArea(tiles)).toBeLessThan(1e-6);
    const covered = tiles.flatMap(t => intersect(region, t)).reduce((s, p) => s + area(p), 0);
    expect(covered).toBeGreaterThan(72000 * 0.97);
    expect(covered).toBeLessThan(72000);
  });
  it("layoutTiles: center pivots at the bbox middle, corner at the lower-left", () => {
    const c = layoutTiles(region, tt(30, 30, "diamond", { start: "center" }), "floor");
    expect(c.some(t => t[0].some(p => dist(p, center) < 1e-6))).toBe(true);
    const k = layoutTiles(region, tt(30, 30, "diamond", { start: "corner" }), "wall");
    expect(k.some(t => t[0].some(p => dist(p, [0, 0]) < 1e-6))).toBe(true);
  });
});

describe("herringbone", () => {
  const tiles = herringboneTiles(box, 60, 15, 0, center, "x");

  it("15x60 covers the region", () => {
    const { pieces } = countPieces(region, tiles, 900);
    expect(Math.abs(total(pieces) - 72000)).toBeLessThan(1);
    expect(pieces.length).toBeGreaterThanOrEqual(80);
  });
  it("every tile is a 15x60 rectangle at +-45 degrees", () => {
    expect(tiles.length).toBeGreaterThan(0);
    for (const t of tiles) {
      const r = t[0];
      expect(r).toHaveLength(4);
      const sides = [0, 1, 2, 3].map(i => dist(r[i], r[(i + 1) % 4]));
      expect(sides[0]).toBeCloseTo(sides[2], 6);
      expect(sides[1]).toBeCloseTo(sides[3], 6);
      expect([sides[0], sides[1]].sort((a, b) => a - b)[0]).toBeCloseTo(15, 6);
      expect([sides[0], sides[1]].sort((a, b) => a - b)[1]).toBeCloseTo(60, 6);
      for (let i = 0; i < 4; i++) {
        const [a, b, c] = [r[i], r[(i + 1) % 4], r[(i + 2) % 4]];
        expect(Math.abs((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))).toBeLessThan(1e-6);
      }
      expect(Math.abs(Math.abs(r[1][0] - r[0][0]) - Math.abs(r[1][1] - r[0][1]))).toBeLessThan(1e-6);
    }
  });
  it("no two tiles overlap", () => {
    expect(overlapArea(tiles)).toBeLessThan(1e-6);
  });
  it("tiles with grout still do not overlap", () => {
    expect(overlapArea(herringboneTiles(box, 60, 15, 0.5, center, "x"))).toBeLessThan(1e-6);
  });
  it("axis y is axis x turned 90 degrees about the pivot", () => {
    const wide = { minX: -250, minY: -280, maxX: 550, maxY: 520, w: 800, h: 800 };
    const rot = ([x, y]: Pt): Pt => [center[0] - (y - center[1]), center[1] + (x - center[0])];
    const key = (p: Pt) => Math.round(p[0] * 1e4) * 1e6 + Math.round(p[1] * 1e4);
    const inner = (p: Pt) => p[0] > 50 && p[0] < 250 && p[1] > 20 && p[1] < 220;
    const a = herringboneTiles(wide, 60, 15, 0.3, center, "x").map(centroid).map(rot).filter(inner).sort((p, q) => key(p) - key(q));
    const b = herringboneTiles(wide, 60, 15, 0.3, center, "y").map(centroid).filter(inner).sort((p, q) => key(p) - key(q));
    expect(a.length).toBeGreaterThan(20);
    expect(b.length).toBe(a.length);
    a.forEach((p, i) => expect(dist(p, b[i])).toBeLessThan(1e-6));
  });
  it("layoutTiles: wall axis is y, rotation 90 gives x; floor follows the longer bbox side", () => {
    const key = (ts: Poly[]) => ts.map(centroid).map(p => p.map(v => v.toFixed(4)).join(":")).sort().join("|");
    const wallY = layoutTiles(region, tt(15, 60, "herringbone", { start: "center" }), "wall");
    const wallX = layoutTiles(region, tt(15, 60, "herringbone", { start: "center", rotation: 90 }), "wall");
    expect(key(wallY)).toBe(key(herringboneTiles(box, 60, 15, 0, center, "y")));
    expect(key(wallX)).toBe(key(herringboneTiles(box, 60, 15, 0, center, "x")));
    // region is 300 x 240: the longer side is x; rotation 90 switches to y
    const floor = layoutTiles(region, tt(15, 60, "herringbone", { start: "center" }), "floor");
    const floorTurned = layoutTiles(region, tt(15, 60, "herringbone", { start: "center", rotation: 90 }), "floor");
    expect(key(floor)).toBe(key(herringboneTiles(box, 60, 15, 0, center, "x")));
    expect(key(floorTurned)).toBe(key(herringboneTiles(box, 60, 15, 0, center, "y")));
  });
});
