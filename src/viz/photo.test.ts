import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { tileDims } from "../engine/layout";
import { computeLayout } from "../engine/results";
import type { Pt } from "../engine/types";
import { averageColor, fitWithin, photoPattern, tileFlip, tileUv } from "./photo";

describe("fitWithin", () => {
  it("scales the longer side down to the limit", () => {
    expect(fitWithin(4000, 3000)).toEqual({ w: 1024, h: 768 });
    expect(fitWithin(3000, 4000)).toEqual({ w: 768, h: 1024 });
  });
  it("leaves a small image alone", () => {
    expect(fitWithin(500, 400)).toEqual({ w: 500, h: 400 });
  });
});

describe("averageColor", () => {
  it("averages the channels", () => {
    expect(averageColor(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]))).toBe("#800080");
  });
  it("is black for no pixels", () => {
    expect(averageColor(new Uint8ClampedArray([]))).toBe("#000000");
  });
});

describe("tileFlip", () => {
  it("is deterministic and uses both turns", () => {
    expect(tileFlip(7)).toBe(tileFlip(7));
    const set = new Set(Array.from({ length: 100 }, (_, i) => tileFlip(i)));
    expect(set.has(0)).toBe(true);
    expect(set.has(180)).toBe(true);
  });
});

describe("tileUv", () => {
  const ring = [[10, 20], [70, 20], [70, 50], [10, 50]] as Pt[]; // 60 x 30
  it("maps tile corners to the photo corners", () => {
    const uv = tileUv(ring, 60);
    expect(uv([10, 20])).toEqual([0, 0]);
    expect(uv([70, 50])).toEqual([1, 1]);
  });
  it("gives a cut piece its place inside the tile, not the whole photo", () => {
    expect(tileUv(ring, 60)([40, 35])).toEqual([0.5, 0.5]);
  });
  it("turns half a turn for flip 180", () => {
    expect(tileUv(ring, 60, 180)([10, 20])).toEqual([1, 1]);
  });
  it("follows a tile turned 45 degrees", () => {
    const k = Math.SQRT1_2;
    const r = [[0, 0], [60 * k, 60 * k], [60 * k - 30 * k, 60 * k + 30 * k], [-30 * k, 30 * k]] as Pt[];
    const [u, v] = tileUv(r, 60)([60 * k, 60 * k]);
    expect(u).toBeCloseTo(1);
    expect(v).toBeCloseTo(0);
  });
  it("turns the photo 90 degrees on a tile whose first edge is not the tile width", () => {
    const uv = tileUv([[0, 0], [30, 0], [30, 60], [0, 60]], 60);
    expect(uv([0, 0])).toEqual([0, 1]);
    expect(uv([30, 60])).toEqual([1, 0]);
  });
});

describe("photoPattern", () => {
  const project = (pattern: "straight" | "diamond" | "herringbone", a = 59.8, b = 59.8) => {
    const p = defaultProject();
    p.floorTiles = { ...p.floorTiles, pattern, a, b };
    return p;
  };
  it("is one tile plus joint for a straight layout", () => {
    const p = project("straight");
    const pat = photoPattern(computeLayout(p).floor!.tiles, tileDims(p.floorTiles), "straight")!;
    expect(pat.cell[0]).toBeCloseTo(59.8 + 0.3);
    expect(pat.cell[1]).toBeCloseTo(59.8 + 0.3);
    expect(pat.angle).toBeCloseTo(0);
  });
  it("is turned 45 degrees for diamond", () => {
    const p = project("diamond");
    const pat = photoPattern(computeLayout(p).floor!.tiles, tileDims(p.floorTiles), "diamond")!;
    expect(pat.angle).toBeCloseTo(Math.PI / 4);
  });
  for (const rotation of [0, 90] as const) {
    it(`reproduces every herringbone tile from its cell (rotation ${rotation})`, () => {
      const p = project("herringbone", 60, 15);
      p.floorTiles.rotation = rotation;
      const layout = computeLayout(p).floor!;
      const pat = photoPattern(layout.tiles, tileDims(p.floorTiles), "herringbone")!;
      const c = Math.cos(pat.angle), s = Math.sin(pat.angle);
      const l1 = pat.t1[0] ** 2 + pat.t1[1] ** 2, l2 = pat.t2[0] ** 2 + pat.t2[1] ** 2;
      expect(layout.tiles.length).toBeGreaterThan(20);
      for (const tile of layout.tiles.slice(0, 200)) {
        const q = tile[0][0];
        const dx = q[0] - pat.origin[0], dy = q[1] - pat.origin[1];
        const f: Pt = [c * dx + s * dy, -s * dx + c * dy]; // back into the tile frame
        const hit = pat.items.some(it => {
          const rx = f[0] - it.x, ry = f[1] - it.y;
          const i = (rx * pat.t1[0] + ry * pat.t1[1]) / l1, j = (rx * pat.t2[0] + ry * pat.t2[1]) / l2;
          return Math.abs(i - Math.round(i)) < 1e-6 && Math.abs(j - Math.round(j)) < 1e-6;
        });
        expect(hit).toBe(true);
      }
    });
  }
});
