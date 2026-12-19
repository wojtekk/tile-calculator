import { rect } from "../geom";
import type { Poly, Pt } from "../types";

const EPS = 1e-9;

export interface TileBox { minX: number; minY: number; maxX: number; maxY: number }

/** Grid of w x h tiles (joint g) whose cell (0, 0) has its lower-left corner at `origin`, covering `box`. */
export function straightTiles(box: TileBox, w: number, h: number, g: number, origin: Pt): Poly[] {
  const px = w + g, py = h + g;
  const i0 = Math.floor((box.minX - origin[0] - w) / px + EPS) + 1;
  const i1 = Math.ceil((box.maxX - origin[0]) / px - EPS) - 1;
  const j0 = Math.floor((box.minY - origin[1] - h) / py + EPS) + 1;
  const j1 = Math.ceil((box.maxY - origin[1]) / py - EPS) - 1;
  const tiles: Poly[] = [];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) tiles.push(rect(origin[0] + i * px, origin[1] + j * py, w, h));
  }
  return tiles;
}
