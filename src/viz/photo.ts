import type { Pattern, Poly, Pt, Ring } from "../engine/types";

const EPS = 1e-6;

/** Largest size with the same aspect ratio that fits `max` on its longer side (never enlarges). */
export function fitWithin(w: number, h: number, max = 1024): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return k === 1 ? { w, h } : { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Mean colour of RGBA pixels as `#rrggbb` (alpha is ignored). */
export function averageColor(rgba: Uint8ClampedArray): string {
  const n = Math.floor(rgba.length / 4);
  if (n === 0) return "#000000";
  const sum = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) sum[c] += rgba[i * 4 + c];
  return "#" + sum.map(s => Math.round(s / n).toString(16).padStart(2, "0")).join("");
}

/** Deterministic 0 / 180 degree turn of a tile photo, from the tile's index in the layout (stable across renders). */
export function tileFlip(index: number): 0 | 180 {
  const h = Math.imul(index + 1, 0x9e3779b1) >>> 0;
  return (h >>> 16) & 1 ? 180 : 0;
}

export interface TileDims { w: number; h: number; g: number }

/**
 * Photo coordinates (0..1, v up) of a plan point for the tile with outline `ring` (counter-clockwise from its
 * lower-left corner). The photo shows one tile of width `w` along its first edge; a tile whose first edge is not `w`
 * long (the upright tiles of herringbone) gets the photo turned by 90 degrees. `flip` 180 turns it half a turn.
 * A cut piece uses the same function, so it shows its own part of the tile instead of the whole photo.
 */
export function tileUv(ring: Ring, w: number, flip: 0 | 180 = 0): (p: Pt) => Pt {
  const [p0, p1, , p3] = ring;
  const e0: Pt = [p1[0] - p0[0], p1[1] - p0[1]], e3: Pt = [p3[0] - p0[0], p3[1] - p0[1]];
  const l0 = e0[0] * e0[0] + e0[1] * e0[1], l3 = e3[0] * e3[0] + e3[1] * e3[1];
  const swapped = Math.abs(Math.sqrt(l0) - w) > EPS * Math.max(1, w);
  return (p: Pt): Pt => {
    const dx = p[0] - p0[0], dy = p[1] - p0[1];
    const along0 = (dx * e0[0] + dy * e0[1]) / l0, along3 = (dx * e3[0] + dy * e3[1]) / l3;
    const [u, v] = swapped ? [along3, 1 - along0] : [along0, along3];
    return flip === 180 ? [1 - u, 1 - v] : [u, v];
  };
}

/** SVG-style affine matrix [a b c d e f]: x' = a x + c y + e, y' = b x + d y + f. */
export type Affine = [number, number, number, number, number, number];
export const mulAffine = (m: Affine, n: Affine): Affine => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

export interface PatternItem { x: number; y: number; w: number; h: number; swapped: boolean }
/**
 * One repeating cell of the tile grid, for an SVG `<pattern>`. `items` are tiles in the tile frame (origin `origin`,
 * x axis turned by `angle`, y up); the grid repeats by `t1` and `t2`, which are orthogonal. Pattern coordinates run
 * along t1 and t2 (`basis` columns), so the cell is an axis-aligned `cell[0]` x `cell[1]` rectangle there.
 * `wrap` lists the lattice shifts to draw, because tiles of the cell can stick out of it.
 */
export interface PhotoPattern {
  origin: Pt; angle: number; items: PatternItem[]; t1: Pt; t2: Pt; cell: [number, number];
  basis: Affine; wrap: [number, number][];
}

/** The repeating cell of a layout, derived from its first tile. Null when there are no tiles. */
export function photoPattern(tiles: Poly[], d: TileDims, pattern: Pattern): PhotoPattern | null {
  const ring = tiles[0]?.[0];
  if (!ring || ring.length < 4) return null;
  const [p0, p1] = ring;
  const angle = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  const { w, h, g } = d;
  let items: PatternItem[], t1: Pt, t2: Pt;
  let wrap: [number, number][] = [[0, 0]];
  if (pattern === "herringbone") {
    const L = Math.max(w, h), S = Math.min(w, h), a = L + g, b = S + g;
    const first = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const H = (x: number, y: number): PatternItem => ({ x, y, w: L, h: S, swapped: Math.abs(L - w) > EPS });
    const V = (x: number, y: number): PatternItem => ({ x, y, w: S, h: L, swapped: Math.abs(S - w) > EPS });
    // the first tile is a horizontal one (first edge L long) or an upright one (S long)
    items = Math.abs(first - L) < Math.abs(first - S) ? [H(0, 0), V(L - S, S + g)] : [V(0, 0), H(S - L, -(S + g))];
    t1 = [a, a]; t2 = [b, -b];
    wrap = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) wrap.push([i, j]);
  } else {
    items = [{ x: 0, y: 0, w, h, swapped: false }];
    t1 = [w + g, 0]; t2 = [0, h + g];
  }
  const l1 = Math.hypot(...t1), l2 = Math.hypot(...t2);
  const e1: Pt = [t1[0] / l1, t1[1] / l1], e2: Pt = [t2[0] / l2, t2[1] / l2];
  return { origin: p0, angle, items, t1, t2, cell: [l1, l2], basis: [e1[0], e1[1], e2[0], e2[1], 0, 0], wrap };
}

/** Pattern coordinates to screen, for `patternTransform`. `screen` maps plan cm to px (y flipped), see `Frame`. */
export function patternTransform(pat: PhotoPattern, screen: Affine): Affine {
  const c = Math.cos(pat.angle), s = Math.sin(pat.angle);
  return mulAffine(mulAffine(screen, [c, s, -s, c, pat.origin[0], pat.origin[1]]), pat.basis);
}

/** Inverse of `basis` (its columns are orthonormal): tile-frame coordinates from pattern coordinates. */
export const basisInverse = (pat: PhotoPattern): Affine => {
  const [e1x, e1y, e2x, e2y] = pat.basis;
  return [e1x, e2x, e1y, e2y, 0, 0];
};

/** Matrix placing a unit-square photo (y down) on a tile of size w x h whose lower-left corner is the origin (y up). */
export const photoMatrix = (it: PatternItem): Affine => (it.swapped ? [0, it.h, it.w, 0, 0, 0] : [it.w, 0, 0, -it.h, 0, it.h]);
