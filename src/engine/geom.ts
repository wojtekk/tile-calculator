import polygonClipping from "polygon-clipping";
import type { MultiPoly, Poly, Ring } from "./types";

export interface Box { minX: number; minY: number; maxX: number; maxY: number; w: number; h: number }

export const rect = (x: number, y: number, w: number, h: number): Poly =>
  [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]];

/** A Poly is Ring[] (ring = Pt[], pt = number[]); a MultiPoly is Poly[]. */
const isMulti = (g: Poly | MultiPoly): g is MultiPoly => Array.isArray(g[0]?.[0]?.[0]);

const toMulti = (g: Poly | MultiPoly): MultiPoly => (isMulti(g) ? g : g.length ? [g] : []);

function ringArea(r: Ring): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

/** Area of a polygon (outer ring minus holes) or a multipolygon. */
export function area(g: Poly | MultiPoly): number {
  let total = 0;
  for (const poly of toMulti(g)) {
    poly.forEach((ring, i) => { total += (i === 0 ? 1 : -1) * ringArea(ring); });
  }
  return total;
}

export const intersect = (a: MultiPoly | Poly, b: Poly): MultiPoly => polygonClipping.intersection(a, b);

export const union = (a: MultiPoly, b: MultiPoly): MultiPoly => polygonClipping.union(a, b);

export const subtract = (a: Poly | MultiPoly, holes: Poly[]): MultiPoly =>
  holes.length ? polygonClipping.difference(a, ...holes) : toMulti(a);

export function bbox(g: Poly | MultiPoly): Box {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const poly of toMulti(g)) {
    for (const [x, y] of poly[0] ?? []) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (minX === Infinity) return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0 };
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}
