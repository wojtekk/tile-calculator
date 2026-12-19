import { area, bbox, intersect } from "./geom";
import type { MultiPoly, Poly, Pt, Ring } from "./types";

export interface Piece { poly: Poly; area: number; whole: boolean; tile: number }

const MIN_PIECE_AREA = 1; // cm²
const WHOLE_TOLERANCE = 0.01;
const EPS = 1e-7;

type Edge = [Pt, Pt];

function edgesOf(region: MultiPoly): Edge[] {
  const edges: Edge[] = [];
  for (const poly of region) {
    for (const ring of poly) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        if (a[0] !== b[0] || a[1] !== b[1]) edges.push([a, b]);
      }
    }
  }
  return edges;
}

/** Does the segment pass through the open interior of the box? */
function crossesInterior([a, b]: Edge, x0: number, y0: number, x1: number, y1: number): boolean {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    return true;
  };
  if (!clip(-dx, a[0] - x0) || !clip(dx, x1 - a[0]) || !clip(-dy, a[1] - y0) || !clip(dy, y1 - a[1])) return false;
  if (t1 - t0 < 1e-12) return false;
  const tm = (t0 + t1) / 2, mx = a[0] + tm * dx, my = a[1] + tm * dy;
  return mx > x0 + EPS && mx < x1 - EPS && my > y0 + EPS && my < y1 - EPS;
}

function inside(region: MultiPoly, x: number, y: number): boolean {
  let inPoly = false;
  for (const poly of region) {
    let n = false;
    for (const ring of poly as Ring[]) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n = !n;
      }
    }
    if (n) inPoly = !inPoly;
  }
  return inPoly;
}

/**
 * Clip every tile against the region; each resulting polygon above 1 cm² is a piece.
 * Fast path: a tile that no region edge crosses is either fully inside (whole) or fully outside,
 * so it needs no polygon clipping.
 */
export function countPieces(region: MultiPoly, tiles: Poly[], tileArea: number): { pieces: Piece[]; whole: number; cut: number } {
  const pieces: Piece[] = [];
  const edges = edgesOf(region);
  const add = (poly: Poly, a: number, tile: number) => {
    if (a > MIN_PIECE_AREA) pieces.push({ poly, area: a, whole: a >= tileArea - WHOLE_TOLERANCE, tile });
  };
  tiles.forEach((tile, index) => {
    const b = bbox(tile);
    if (!edges.some(e => crossesInterior(e, b.minX, b.minY, b.maxX, b.maxY))) {
      if (inside(region, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2)) add(tile, area(tile), index);
      return;
    }
    for (const poly of intersect(region, tile)) add(poly, area(poly), index);
  });
  const whole = pieces.filter(p => p.whole).length;
  return { pieces, whole, cut: pieces.length - whole };
}

/** Cut pieces much narrower than the tile (under a third of its width or height). */
export function narrowPieces(pieces: Piece[], w: number, h: number): Piece[] {
  return pieces.filter(p => {
    if (p.whole) return false;
    const b = bbox(p.poly);
    return b.w < w / 3 - EPS || b.h < h / 3 - EPS;
  });
}
