import type { RevealStrip } from "./areas";
import { countPieces } from "./count";
import { rect } from "./geom";
import { straightTiles } from "./layout/straight";

/** Tiles needed for a group of strips of one depth, cut lengthwise from tiles (variant A or B). */
function stripVariant(lengths: number[], d: number, stripLen: number, across: number, g: number): number {
  const perTile = Math.floor((across + g) / (d + g));
  if (perTile < 1) return Infinity;
  const strips = lengths.reduce((sum, len) => sum + Math.ceil(len / (stripLen + g)), 0);
  return Math.ceil(strips / perTile);
}

/** Strips deeper than the longer tile side are tiled directly: straight layout from the corner. */
function tiledDirectly(strips: RevealStrip[], a: number, b: number, g: number): number {
  let total = 0;
  for (const { length, depth } of strips) {
    const region = rect(0, 0, length, depth);
    const tiles = straightTiles({ minX: 0, minY: 0, maxX: length, maxY: depth }, a, b, g, [0, 0]);
    const { whole, cut } = countPieces([region], tiles, a * b);
    total += whole + cut;
  }
  return total;
}

/**
 * Tiles for the reveal strips (ościeża) of one wall. Strips are grouped by depth; for each group
 * the cheaper of variant A (strips of length L from one tile) and variant B (strips of length S) is used.
 */
export function revealTiles(strips: RevealStrip[], a: number, b: number, groutMm: number): number {
  const g = groutMm / 10;
  const L = Math.max(a, b), S = Math.min(a, b);
  const byDepth = new Map<number, RevealStrip[]>();
  for (const strip of strips) byDepth.set(strip.depth, [...(byDepth.get(strip.depth) ?? []), strip]);

  let total = 0;
  for (const [d, group] of byDepth) {
    if (d > L) { total += tiledDirectly(group, a, b, g); continue; }
    const lengths = group.map(s => s.length);
    const A = d <= S ? stripVariant(lengths, d, L, S, g) : Infinity;
    const B = stripVariant(lengths, d, S, L, g);
    total += Math.min(A, B);
  }
  return total;
}
