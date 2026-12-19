import { bbox } from "../geom";
import type { MultiPoly, Poly, Pt, Surface, TileSettings } from "../types";
import { diamondTiles } from "./diamond";
import { herringboneTiles } from "./herringbone";
import { axisOrigin } from "./start";
import { straightTiles } from "./straight";

export function tileDims(t: TileSettings): { w: number; h: number; g: number } {
  const turned = t.rotation === 90;
  return { w: turned ? t.b : t.a, h: turned ? t.a : t.b, g: t.grout / 10 };
}

/** Tile polygons covering the region (not clipped). Walls start from the floor; the floor honours `t.start` on both axes. */
export function layoutTiles(region: MultiPoly, t: TileSettings, surface: Surface): Poly[] {
  const { w, h, g } = tileDims(t);
  const box = bbox(region);
  if (box.w <= 0 || box.h <= 0) return [];
  if (t.pattern !== "straight") {
    const pivot: Pt = t.start === "center" ? [box.minX + box.w / 2, box.minY + box.h / 2] : [box.minX, box.minY];
    if (t.pattern === "diamond") return diamondTiles(box, w, h, g, pivot);
    // Herringbone axis: walls y (x when turned); floor along the longer bbox side (the shorter when turned).
    const along = surface === "wall" ? "y" : box.w >= box.h ? "x" : "y";
    const axis = t.rotation === 90 ? (along === "x" ? "y" : "x") : along;
    return herringboneTiles(box, Math.max(w, h), Math.min(w, h), g, pivot, axis);
  }
  const x0 = axisOrigin(box.minX, box.w, w, g, t.start);
  const y0 = axisOrigin(box.minY, box.h, h, g, surface === "wall" ? "corner" : t.start);
  return straightTiles(box, w, h, g, [x0, y0]);
}
