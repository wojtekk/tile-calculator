import { bbox } from "../geom";
import type { MultiPoly, Poly, Surface, TileSettings } from "../types";
import { axisOrigin } from "./start";
import { straightTiles } from "./straight";

export function tileDims(t: TileSettings): { w: number; h: number; g: number } {
  const turned = t.rotation === 90;
  return { w: turned ? t.b : t.a, h: turned ? t.a : t.b, g: t.grout / 10 };
}

/** Tile polygons covering the region (not clipped). Walls start from the floor; the floor honours `t.start` on both axes. */
export function layoutTiles(region: MultiPoly, t: TileSettings, surface: Surface): Poly[] {
  if (t.pattern !== "straight") throw new Error(`pattern ${t.pattern} is not implemented yet`);
  const { w, h, g } = tileDims(t);
  const box = bbox(region);
  if (box.w <= 0 || box.h <= 0) return [];
  const x0 = axisOrigin(box.minX, box.w, w, g, t.start);
  const y0 = axisOrigin(box.minY, box.h, h, g, surface === "wall" ? "corner" : t.start);
  return straightTiles(box, w, h, g, [x0, y0]);
}
