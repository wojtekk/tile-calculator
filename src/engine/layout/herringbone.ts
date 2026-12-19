import { bbox } from "../geom";
import type { Poly, Pt } from "../types";
import { frameBox, turnAbout } from "./diamond";
import type { TileBox } from "./straight";

/**
 * Herringbone ("jodełka"): L x S tiles (L >= S, joint g) in pairs at 90 degrees, each pair stepping along the pattern axis.
 *
 * Built in a pattern frame with the pair contact point P at `pivot`: a horizontal tile H = [-L,0] x [-S,0] and a
 * vertical tile V = [-S,0] x [g, g+L] resting on it, repeated by T1 = (L+g, L+g) (along the zigzag) and
 * T2 = (S+g, -(S+g)) (to the next zigzag). The frame is then turned -45 degrees (axis "x": the zigzag runs along x)
 * or +45 degrees (axis "y") about `pivot`, so the tiles end up at +-45 degrees to the axis.
 */
export function herringboneTiles(box: TileBox, L: number, S: number, g: number, pivot: Pt, axis: "x" | "y"): Poly[] {
  const angle = (axis === "x" ? -1 : 1) * (Math.PI / 4);
  const a = L + g, b = S + g;
  const m = frameBox(box, pivot, angle, L + S + g + 1);
  // p = i*T1 + j*T2 gives i = (x + y) / 2a and j = (x - y) / 2b, with the frame origin at `pivot`.
  const corners: Pt[] = [[m.minX, m.minY], [m.maxX, m.minY], [m.maxX, m.maxY], [m.minX, m.maxY]];
  const is = corners.map(([x, y]) => ((x - pivot[0]) + (y - pivot[1])) / (2 * a));
  const js = corners.map(([x, y]) => ((x - pivot[0]) - (y - pivot[1])) / (2 * b));
  const i0 = Math.floor(Math.min(...is)), i1 = Math.ceil(Math.max(...is));
  const j0 = Math.floor(Math.min(...js)), j1 = Math.ceil(Math.max(...js));

  const ring = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const tiles: Poly[] = [];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const ox = pivot[0] + i * a + j * b, oy = pivot[1] + i * a - j * b;
      for (const r of [ring(ox - L, oy - S, L, S), ring(ox - S, oy + g, S, L)]) {
        const tile: Poly = [r.map(p => turnAbout(p, pivot, angle))];
        const t = bbox(tile);
        if (t.maxX > box.minX && t.minX < box.maxX && t.maxY > box.minY && t.minY < box.maxY) tiles.push(tile);
      }
    }
  }
  return tiles;
}
