import type { WallSurface } from "./areas";
import { rect, subtract, union } from "./geom";
import { bboxOf, outline } from "./shape";
import type { MultiPoly, Pt, Shape } from "./types";

/**
 * Tiled region of a wall in wall coordinates (x along the wall, y up from the floor):
 * (base up to tileHeight, if the wall is tiled) ∪ (tiled zones) − (doors, windows, untiled zones).
 */
export function wallRegion(w: WallSurface): MultiPoly {
  const holes = w.cuts.map(c => rect(c.x, c.sill, c.width, c.height));
  if (w.zones.length === 0) return subtract(rect(0, 0, w.length, w.tileHeight), holes);
  let region: MultiPoly = w.tiled ? [rect(0, 0, w.length, w.tileHeight)] : [];
  for (const z of w.zones) region = union(region, [rect(z.x, z.sill, z.width, z.height)]);
  return subtract(region, holes);
}

/** Floor outline with y pointing up and the origin at the bottom-left of the bounding box. */
export function floorRegion(shape: Shape): MultiPoly {
  const ring = outline(shape);
  const { h } = bboxOf(ring);
  return [[ring.map(([x, y]): Pt => [x, h - y])]];
}
