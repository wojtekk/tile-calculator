import type { TileSettings } from "./types";

/** Pieces from the surface method: ceil(net · (1 + waste) / ((a + g)(b + g))). */
export function areaMethod(netCm2: number, t: TileSettings): number {
  const g = t.grout / 10;
  return Math.ceil((netCm2 * (1 + t.wastePct / 100)) / ((t.a + g) * (t.b + g)));
}
