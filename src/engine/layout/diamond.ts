import type { Poly, Pt } from "../types";
import { straightTiles, type TileBox } from "./straight";

/** Rotate `p` about `pivot` by `angle` radians (counter-clockwise, y up). */
export function turnAbout(p: Pt, pivot: Pt, angle: number): Pt {
  const c = Math.cos(angle), s = Math.sin(angle);
  const dx = p[0] - pivot[0], dy = p[1] - pivot[1];
  return [pivot[0] + c * dx - s * dy, pivot[1] + s * dx + c * dy];
}

/** Bounding box of `box` seen from a frame turned by `angle` about `pivot` (inverse rotation of its corners). */
export function frameBox(box: TileBox, pivot: Pt, angle: number, margin = 0): TileBox {
  const corners: Pt[] = [[box.minX, box.minY], [box.maxX, box.minY], [box.maxX, box.maxY], [box.minX, box.maxY]];
  const seen = corners.map(c => turnAbout(c, pivot, -angle));
  return {
    minX: Math.min(...seen.map(p => p[0])) - margin, maxX: Math.max(...seen.map(p => p[0])) + margin,
    minY: Math.min(...seen.map(p => p[1])) - margin, maxY: Math.max(...seen.map(p => p[1])) + margin,
  };
}

/**
 * Diamond ("karo"): the straight w x h grid (joint g) turned 45 degrees about `pivot`,
 * with the lower-left corner of one tile at `pivot`. Covers `box`.
 */
export function diamondTiles(box: TileBox, w: number, h: number, g: number, pivot: Pt): Poly[] {
  const angle = Math.PI / 4;
  return straightTiles(frameBox(box, pivot, angle), w, h, g, pivot)
    .map(tile => tile.map(ring => ring.map(p => turnAbout(p, pivot, angle))));
}
