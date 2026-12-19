import { describe, expect, it } from "vitest";
import { countPieces, narrowPieces } from "./count";
import { defaultTiles } from "./defaults";
import { area, bbox } from "./geom";
import { layoutTiles, tileDims } from "./layout";
import { axisOrigin } from "./layout/start";
import { floorRegion, wallRegion } from "./regions";
import type { OpeningCut, WallSurface } from "./areas";
import type { Poly, Shape, TileSettings } from "./types";

const door = (x: number, width: number, height: number): OpeningCut =>
  ({ openingId: "d", type: "door", x, sill: 0, width, height, area: width * height, tiledHeight: height });

const wall = (length: number, tileHeight: number, cuts: OpeningCut[] = []): WallSurface =>
  ({ id: "A", length, tiled: true, tileHeight, gross: length * tileHeight, cuts, zones: [], hasTiles: true, strips: [], revealArea: 0, net: 0 });

const t = (a: number, b: number, grout: number, start: "center" | "corner" = "corner"): TileSettings =>
  ({ ...defaultTiles("wall"), a, b, grout, start });

const run = (len: number, h: number, tt: TileSettings, cuts: OpeningCut[] = []) => {
  const r = wallRegion(wall(len, h, cuts));
  const { w, h: th } = tileDims(tt);
  return countPieces(r, layoutTiles(r, tt, "wall"), w * th);
};

describe("straight layout on walls", () => {
  it("300x240, 30x60, no grout", () =>
    expect(run(300, 240, t(30, 60, 0))).toMatchObject({ whole: 40, cut: 0 }));
  it("2 mm grout", () =>
    expect(run(300, 240, t(30, 60, 2))).toMatchObject({ whole: 27, cut: 13 }));
  it("door 80x200 from x=30", () => {
    const r = run(300, 240, t(30, 60, 0), [door(30, 80, 200)]);
    expect(r.pieces.length).toBe(34);
    expect(r).toMatchObject({ whole: 28, cut: 6 });
  });
  it("center: 310 cm puts a joint in the middle", () => {
    const r = run(310, 60, t(60, 60, 0, "center"));
    expect(r.pieces.length).toBe(6);
    expect(r.cut).toBe(2);
  });
  it("corner: 310 cm leaves a narrow 10 cm strip", () => {
    const r = run(310, 60, t(60, 60, 0));
    expect(narrowPieces(r.pieces, 60, 60)).toHaveLength(1);
  });
  it("Review Focus 2: door 60x240 at the left edge gives 32 whole, no cuts", () =>
    expect(run(300, 240, t(30, 60, 0), [door(0, 60, 240)])).toMatchObject({ whole: 32, cut: 0 }));
  it("window touching the wall end creates no phantom pieces", () => {
    const win: OpeningCut = { openingId: "w", type: "window", x: 240, sill: 60, width: 60, height: 120, area: 7200, tiledHeight: 120 };
    expect(run(300, 240, t(30, 60, 0), [win])).toMatchObject({ whole: 36, cut: 0 });
  });
  it("rotation 90 swaps tile sides", () => {
    expect(tileDims({ ...t(30, 60, 2), rotation: 90 })).toEqual({ w: 60, h: 30, g: 0.2 });
    expect(tileDims(t(30, 60, 2))).toEqual({ w: 30, h: 60, g: 0.2 });
  });
});

describe("floor", () => {
  const rect: Shape = { kind: "rect", dims: { A: 120, B: 120 }, rotation: 0, roomHeight: 250 };
  it("120x120 centered with 60x60 tiles gives 4 whole", () => {
    const tt = { ...defaultTiles("floor"), a: 60, b: 60, grout: 0 };
    const r = floorRegion(rect);
    expect(countPieces(r, layoutTiles(r, tt, "floor"), 3600)).toMatchObject({ whole: 4, cut: 0 });
  });
  it("L floor keeps its area, starts at the origin and has the notch bottom-right (y up)", () => {
    const r = floorRegion({ kind: "L", dims: { A: 178, F: 283, C: 30, D: 127 }, rotation: 0, roomHeight: 250 });
    expect(area(r)).toBeCloseTo(178 * 283 - 30 * 127, 6);
    expect(bbox(r)).toMatchObject({ minX: 0, minY: 0, w: 178, h: 283 });
    const tt = { ...defaultTiles("floor"), a: 10, b: 10, grout: 0, start: "corner" as const };
    const c = countPieces(r, layoutTiles(r, tt, "floor"), 100);
    const inNotch = (p: Poly) => { const b = bbox(p); return b.minX >= 148 - 1e-6 && b.minY < 127 - 1e-6; };
    expect(c.pieces.some(p => inNotch(p.poly))).toBe(false);
  });
});

describe("grout > 0 centering", () => {
  it("edge inside the grout joint counts as a full tile: 120 cm, 59.8 tile, 2 mm", () => {
    // pitch 60; joint variant x0 = 60.1 -> tiles [0.1, 59.9] and [60.1, 119.9] (2 whole);
    // tile-middle variant x0 = 30.1 -> two ~29.9 cm edge pieces.
    expect(axisOrigin(0, 120, 59.8, 0.2, "center")).toBeCloseTo(60.1, 9);
  });
  it("floor 120x120, 59.8 tiles, 3 mm grout gives 4 whole", () => {
    // pitch 60.1; joint variant x0 = 60.15 -> per axis [0.05, 59.85] and [60.15, 119.95]
    const tt = { ...defaultTiles("floor"), a: 59.8, b: 59.8, grout: 3 };
    const r = floorRegion({ kind: "rect", dims: { A: 120, B: 120 }, rotation: 0, roomHeight: 250 });
    expect(countPieces(r, layoutTiles(r, tt, "floor"), 59.8 * 59.8)).toMatchObject({ whole: 4, cut: 0 });
  });
});

describe("axisOrigin", () => {
  it("corner starts at min", () => expect(axisOrigin(5, 100, 30, 0.2, "corner")).toBe(5));
  it("center prefers the variant with wider edge pieces, tie goes to tile-middle", () => {
    expect(axisOrigin(0, 310, 60, 0, "center")).toBe(155);
    expect(axisOrigin(0, 300, 60, 0, "center")).toBe(120);
  });
});

describe("countPieces", () => {
  it("fast path handles a 2x2 mosaic quickly", () => {
    const tt = { ...defaultTiles("wall"), a: 2, b: 2, grout: 2, start: "corner" as const };
    const r = wallRegion(wall(320, 232, [door(30, 80, 200)]));
    const t0 = performance.now();
    const c = countPieces(r, layoutTiles(r, tt, "wall"), 4);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(c.whole).toBeGreaterThan(10000);
  });
  it("drops slivers of 1 cm2 or less", () => {
    const r = wallRegion(wall(100, 100));
    const tiles: Poly[] = [[[[0, 0], [100, 0], [100, 0.005], [0, 0.005]]]];
    expect(countPieces(r, tiles, 10000).pieces).toHaveLength(0);
  });
});
