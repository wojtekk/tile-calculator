import type { Msg } from "./types";
import { areaMethod } from "./areaMethod";
import { buy, chem } from "./chem";
import { countPieces, narrowPieces, type Piece } from "./count";
import { entryDoor, wallLink } from "./entry";
import { layoutPlan, tileDims } from "./layout";
import type { FloorGrid, PlanCtx } from "./layout/rules";
import { floorRegion, wallRegion } from "./regions";
import { revealTiles } from "./reveals";
import { bbox } from "./geom";
import { tilesForCuts, type Rect } from "./offcuts";
import { surfaceReport, type SurfaceReport } from "./areas";
import { validate, type Issue } from "./validate";
import type { MultiPoly, Poly, Project, Pt, RuleId, Surface, TileSettings, WallId } from "./types";

export interface SurfaceLayout { region: MultiPoly; pieces: Piece[]; narrow: Piece[]; tiles: Poly[]; origin: Pt | null; applied: RuleId[] }
export interface Layout { walls: Record<WallId, SurfaceLayout>; floor: SurfaceLayout | null; report: SurfaceReport; issues: Issue[] }
export type SurfaceResult =
  | { ok: true; netCm2: number; whole: number; cut: number; cutTiles: number; fromOffcuts: number; revealTiles: number; layoutSum: number; layoutTotal: number;
      areaPcs: number; diffPcs: number; diffPct: number; buy: ReturnType<typeof buy>;
      chem: ReturnType<typeof chem> | null; narrow: number; warnings: Msg[] }
  | { ok: false; issues: Issue[] };
export type Results = { walls: SurfaceResult; floor: SurfaceResult };

const EMPTY_REPORT: SurfaceReport = { walls: [], wallsNet: 0, floor: 0, floorBox: { w: 0, h: 0 } };

/** Issues that make a surface impossible to lay out: shape issues block both, wall issues the walls, tile issues their own surface. */
function blocking(issues: Issue[], surface: Surface): Issue[] {
  return issues.filter(i => i.scope === "shape" || (i.scope === "wall" && surface === "wall") || (i.scope === "tiles" && i.surface === surface));
}

function surfaceLayout(region: MultiPoly, t: TileSettings, surface: Surface, ctx: PlanCtx): SurfaceLayout {
  const { tiles, origin, applied } = layoutPlan(region, t, surface, ctx);
  const { pieces } = countPieces(region, tiles, t.a * t.b);
  const { w, h } = tileDims(t);
  return { region, pieces, narrow: t.pattern === "straight" ? narrowPieces(pieces, w, h) : [], tiles, origin, applied };
}

/** Tile polygons and clipped pieces per surface. Surfaces with blocking issues get no layout (the layout loops need valid sizes). */
export function computeLayout(p: Project): Layout {
  const issues = validate(p);
  const report = issues.some(i => i.scope === "shape") ? EMPTY_REPORT : surfaceReport(p);
  const floor = blocking(issues, "floor").length === 0
    ? surfaceLayout(floorRegion(p.shape), p.floorTiles, "floor", { rules: p.layoutRules.floor, entry: entryDoor(p), floor: null, wall: null })
    : null;
  const walls: Record<WallId, SurfaceLayout> = {};
  if (blocking(issues, "wall").length === 0) {
    const grid: FloorGrid | null = floor?.origin && p.floorTiles.pattern === "straight" ? { origin: floor.origin, ...tileDims(p.floorTiles) } : null;
    for (const w of report.walls) {
      if (w.hasTiles && w.length > 0 && (w.tileHeight > 0 || !w.tiled)) {
        const ctx: PlanCtx = { rules: p.layoutRules.wall, entry: null, floor: grid, wall: grid ? wallLink(p, w.id) : null };
        walls[w.id] = surfaceLayout(wallRegion(w), p.wallTiles, "wall", ctx);
      }
    }
  }
  return { walls, floor, report, issues };
}

/** Rules that decided the grid of a surface, deduplicated over its layouts. */
export function appliedRules(layout: Layout, surface: Surface): RuleId[] {
  const ls = surface === "floor" ? (layout.floor ? [layout.floor] : []) : Object.values(layout.walls);
  return [...new Set(ls.flatMap(l => l.applied))];
}

function cutRects(pieces: Piece[]): Rect[] {
  return pieces.filter(x => !x.whole).map(x => {
    const b = bbox(x.poly);
    return { w: b.maxX - b.minX, h: b.maxY - b.minY };
  });
}

function surfaceResult(netCm2: number, layouts: SurfaceLayout[], reveal: number, t: TileSettings): SurfaceResult {
  const pieces = layouts.flatMap(l => l.pieces);
  const whole = pieces.filter(x => x.whole).length;
  const cut = pieces.length - whole;
  const cutTiles = t.pattern === "straight" ? tilesForCuts(cutRects(pieces), tileDims(t), t.cutMargin) : cut;
  const layoutSum = whole + cutTiles + reveal;
  const layoutTotal = Math.ceil(layoutSum * (1 + t.breakagePct / 100));
  const areaPcs = areaMethod(netCm2, t);
  const narrow = layouts.reduce((s, l) => s + l.narrow.length, 0);
  return {
    ok: true, netCm2, whole, cut, cutTiles, fromOffcuts: cut - cutTiles, revealTiles: reveal, layoutSum, layoutTotal, areaPcs,
    diffPcs: layoutTotal - areaPcs, diffPct: areaPcs > 0 ? ((layoutTotal - areaPcs) / areaPcs) * 100 : 0,
    buy: buy(layoutTotal, t), chem: t.chem.on ? chem(netCm2, t) : null, narrow,
    warnings: narrow > 0 ? [{ key: "results.narrowStrips", params: { count: narrow } }] : [],
  };
}

export function computeResults(p: Project, layout: Layout): Results {
  const wallIssues = blocking(layout.issues, "wall");
  const floorIssues = blocking(layout.issues, "floor");
  let walls: SurfaceResult = { ok: false, issues: wallIssues };
  if (wallIssues.length === 0) {
    const tiled = layout.report.walls.filter(w => w.hasTiles);
    const reveal = tiled.reduce((s, w) => s + revealTiles(w.strips, p.wallTiles.a, p.wallTiles.b, p.wallTiles.grout), 0);
    walls = surfaceResult(layout.report.wallsNet, Object.values(layout.walls), reveal, p.wallTiles);
  }
  const floor: SurfaceResult = floorIssues.length === 0 && layout.floor
    ? surfaceResult(layout.report.floor, [layout.floor], 0, p.floorTiles)
    : { ok: false, issues: floorIssues };
  return { walls, floor };
}
