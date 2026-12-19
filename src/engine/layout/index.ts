import { bbox } from "../geom";
import type { MultiPoly, Poly, Pt, RuleId, Surface, TileSettings } from "../types";
import { diamondTiles } from "./diamond";
import { herringboneTiles } from "./herringbone";
import { NO_RULES, planOrigins, type PlanCtx } from "./rules";
import { straightTiles } from "./straight";

export function tileDims(t: TileSettings): { w: number; h: number; g: number } {
  const turned = t.rotation === 90;
  return { w: turned ? t.b : t.a, h: turned ? t.a : t.b, g: t.grout / 10 };
}

/**
 * Tile polygons covering the region (not clipped), plus where the "straight" grid starts and which rules decided it.
 * Walls start from the floor; the floor honours `t.start` and the ordered rules in `ctx`.
 */
export function layoutPlan(region: MultiPoly, t: TileSettings, surface: Surface, ctx: PlanCtx = NO_RULES):
  { tiles: Poly[]; origin: Pt | null; applied: RuleId[] } {
  const { w, h, g } = tileDims(t);
  const box = bbox(region);
  if (box.w <= 0 || box.h <= 0) return { tiles: [], origin: null, applied: [] };
  if (t.pattern !== "straight") {
    const pivot: Pt = t.start === "center" ? [box.minX + box.w / 2, box.minY + box.h / 2] : [box.minX, box.minY];
    if (t.pattern === "diamond") return { tiles: diamondTiles(box, w, h, g, pivot), origin: null, applied: [] };
    // Herringbone axis: walls y (x when turned); floor along the longer bbox side (the shorter when turned).
    const along = surface === "wall" ? "y" : box.w >= box.h ? "x" : "y";
    const axis = t.rotation === 90 ? (along === "x" ? "y" : "x") : along;
    return { tiles: herringboneTiles(box, Math.max(w, h), Math.min(w, h), g, pivot, axis), origin: null, applied: [] };
  }
  const { x0, y0, applied } = planOrigins(box, t, surface, ctx);
  return { tiles: straightTiles(box, w, h, g, [x0, y0]), origin: [x0, y0], applied };
}

export function layoutTiles(region: MultiPoly, t: TileSettings, surface: Surface, ctx: PlanCtx = NO_RULES): Poly[] {
  return layoutPlan(region, t, surface, ctx).tiles;
}
