import type { WallSurface } from "./areas";
import { rect, subtract } from "./geom";
import { bboxOf, outline } from "./shape";
import type { MultiPoly, Pt, Shape } from "./types";

/** Wall in wall coordinates (x along the wall, y up from the floor) minus the opening cut-outs. */
export const wallRegion = (w: WallSurface): MultiPoly =>
  subtract(rect(0, 0, w.length, w.tileHeight), w.cuts.map(c => rect(c.x, c.sill, c.width, c.height)));

/** Floor outline with y pointing up and the origin at the bottom-left of the bounding box. */
export function floorRegion(shape: Shape): MultiPoly {
  const ring = outline(shape);
  const { h } = bboxOf(ring);
  return [[ring.map(([x, y]): Pt => [x, h - y])]];
}
