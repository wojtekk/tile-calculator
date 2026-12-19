import type { Box } from "../geom";
import type { Pt, RuleId, RuleState, Surface, TileSettings } from "../types";
import { tileDims } from "./index";
import { axisOrigin, narrowestPiece } from "./start";

const EPS = 1e-9;

/** Entry door wall in floor-region coordinates (y up). `axis` is perpendicular to the wall. */
export interface EntryDoor { axis: "x" | "y"; line: number; interiorPositive: boolean; centre: number }
export interface FloorGrid { origin: Pt; w: number; h: number; g: number }
export interface WallLink { axis: "x" | "y"; start: number; dir: 1 | -1 }
export interface PlanCtx { rules: RuleState[]; entry: EntryDoor | null; floor: FloorGrid | null; wall: WallLink | null }
export interface OriginPlan { x0: number; y0: number; applied: RuleId[] }

export const NO_RULES: PlanCtx = { rules: [], entry: null, floor: null, wall: null };

/** Where the "straight" grid starts: the old "Start" baseline, then the ordered rules; a rule that decides an axis claims it. */
export function planOrigins(box: Box, t: TileSettings, surface: Surface, ctx: PlanCtx): OriginPlan {
  const { w, h, g } = tileDims(t);
  const wall = surface === "wall";
  const o = {
    x: axisOrigin(box.minX, box.w, w, g, t.start),
    y: wall ? (t.startV === "top" ? box.maxY - h : box.minY) : axisOrigin(box.minY, box.h, h, g, t.start),
  };
  const claimed = { x: false, y: wall };
  const applied: RuleId[] = [];
  const size = { x: w, y: h };
  const min = { x: box.minX, y: box.minY };
  const len = { x: box.w, y: box.h };

  for (const r of ctx.rules) {
    if (!r.on) continue;
    if (r.id === "doorWall") {
      const e = ctx.entry;
      if (wall || !e || claimed[e.axis]) continue;
      o[e.axis] = e.interiorPositive ? e.line : e.line - size[e.axis];
      claimed[e.axis] = true;
      applied.push("doorWall");
    } else if (r.id === "viewAxis") {
      const e = ctx.entry;
      if (wall || !e) continue;
      const a = e.axis === "x" ? "y" : "x";
      if (claimed[a]) continue;
      o[a] = e.centre - size[a] / 2;
      claimed[a] = true;
      applied.push("viewAxis");
    } else if (r.id === "noNarrow") {
      let changed = false;
      for (const a of ["x", "y"] as const) {
        if (claimed[a]) continue;
        const s = size[a], need = s / 3 - EPS;
        const narrowest = (v: number) => narrowestPiece(min[a], len[a], s, g, v);
        if (narrowest(o[a]) >= need) continue;
        const c = min[a] + len[a] / 2;
        const cands = [c - s / 2, c + g / 2, min[a]];
        const best = cands.find(v => narrowest(v) >= need)
          ?? cands.reduce((m, v) => (narrowest(v) > narrowest(m) ? v : m));
        if (Math.abs(best - o[a]) < EPS) continue;
        o[a] = best;
        claimed[a] = true;
        changed = true;
      }
      if (changed) applied.push("noNarrow");
    } else if (r.id === "wallsMatchFloor") {
      const f = ctx.floor, l = ctx.wall;
      if (!wall || claimed.x || !f || !l) continue;
      const pitch = (l.axis === "x" ? f.w : f.h) + f.g;
      if (!(pitch > 0)) continue;
      // Wall coordinate u of the tile whose floor-frame lower edge is a floor tile start edge; keep the one nearest the baseline.
      const edge = l.axis === "x" ? f.origin[0] : f.origin[1];
      const base = l.dir > 0 ? edge - l.start : l.start - edge - w;
      const u = base + Math.round((o.x - base) / pitch) * pitch;
      if (Math.abs(u - o.x) < EPS) continue;
      o.x = u;
      claimed.x = true;
      applied.push("wallsMatchFloor");
    }
  }
  return { x0: o.x, y0: o.y, applied };
}
