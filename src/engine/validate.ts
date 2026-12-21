import type { Msg, Project, Surface, TileSettings } from "./types";
import { inputDims, neighbours, wallSegments } from "./shape";
import { isCutting, openingX } from "./openings";

export interface Issue {
  scope: "shape" | "wall" | "tiles";
  surface?: Surface;
  wallId?: string;
  openingId?: string;
  field?: string;
  msg: Msg;
}

const EPS = 1e-6;
const POSITIVE: Msg = { key: "errors.dimPositive" };
const NON_NEGATIVE: Msg = { key: "errors.nonNegative" };

function shapeIssues(p: Project): Issue[] {
  const { kind, dims, roomHeight } = p.shape;
  const out: Issue[] = [];
  const bad = (field: string, msg: Msg) => out.push({ scope: "shape", field, msg });
  for (const { id } of inputDims(kind)) {
    if (!(dims[id] > 0)) bad(id, POSITIVE);
  }
  if (!(roomHeight > 0)) bad("roomHeight", POSITIVE);
  if (out.length) return out; // relations below are meaningless with non-positive dims
  if (kind === "L") {
    if (dims.C >= dims.A) bad("C", { key: "errors.notchSmaller" });
    if (dims.D >= dims.F) bad("D", { key: "errors.notchSmaller" });
  } else if (kind === "T") {
    if (dims.G + dims.E >= dims.A) bad("E", { key: "errors.stemInBeam" });
    if (dims.G <= 0) bad("G", { key: "errors.stemInBeam" });
  }
  return out;
}

function wallIssues(p: Project): Issue[] {
  const out: Issue[] = [];
  const { roomHeight } = p.shape;
  for (const seg of wallSegments(p.shape)) {
    const wall = p.walls[seg.id];
    if (!wall) continue;
    const left = neighbours(p.shape, seg.id)[0];
    if (wall.tiled && wall.tileHeight > roomHeight) {
      out.push({ scope: "wall", wallId: seg.id, field: "tileHeight",
        msg: { key: "errors.tileHeightAboveRoom" } });
    }
    const valid: { id: string; x0: number; x1: number; y0: number; y1: number }[] = [];
    for (const o of wall.openings) {
      const x = openingX(o, seg.length, left);
      const aboveRoom = o.sill + o.height > roomHeight + EPS;
      const zoneTooHigh = o.type === "zone" && aboveRoom;
      const outside = o.width <= 0 || o.height <= 0 || x < -EPS || x + o.width > seg.length + EPS
        || o.sill < -EPS || (aboveRoom && !zoneTooHigh);
      if (outside) {
        out.push({ scope: "wall", wallId: seg.id, openingId: o.id, msg: { key: "errors.openingOutside" } });
      } else if (zoneTooHigh) {
        out.push({ scope: "wall", wallId: seg.id, openingId: o.id, msg: { key: "errors.zoneAboveRoom" } });
      } else if (isCutting(o)) {
        valid.push({ id: o.id, x0: x, x1: x + o.width, y0: o.sill, y1: o.sill + o.height });
      }
    }
    const overlapping = new Set<string>();
    for (let i = 0; i < valid.length; i++) {
      for (let j = i + 1; j < valid.length; j++) {
        const a = valid[i], b = valid[j];
        if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > EPS && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > EPS) {
          overlapping.add(a.id);
          overlapping.add(b.id);
        }
      }
    }
    for (const o of valid) {
      if (overlapping.has(o.id)) {
        out.push({ scope: "wall", wallId: seg.id, openingId: o.id, msg: { key: "errors.openingsOverlap" } });
      }
    }
  }
  return out;
}

function tileIssues(surface: Surface, t: TileSettings): Issue[] {
  const out: Issue[] = [];
  const bad = (field: string, msg: Msg) => out.push({ scope: "tiles", surface, field, msg });
  if (!(t.a > 0)) bad("a", POSITIVE);
  if (!(t.b > 0)) bad("b", POSITIVE);
  if (!(t.grout >= 0)) bad("grout", POSITIVE);
  if (!Number.isFinite(t.a)) bad("a", POSITIVE);
  if (!Number.isFinite(t.b)) bad("b", POSITIVE);
  if (!Number.isFinite(t.grout)) bad("grout", POSITIVE);
  if (!(t.wastePct >= 0) || !Number.isFinite(t.wastePct)) bad("wastePct", NON_NEGATIVE);
  if (!(t.breakagePct >= 0) || !Number.isFinite(t.breakagePct)) bad("breakagePct", NON_NEGATIVE);
  if (!(t.cutMargin >= 0) || !Number.isFinite(t.cutMargin)) bad("cutMargin", NON_NEGATIVE);
  if (t.perPack !== null && !(t.perPack > 0 && Number.isFinite(t.perPack))) bad("perPack", POSITIVE);
  if (t.chem.on) {
    const c = t.chem;
    if (!(c.thickness >= 0) || !Number.isFinite(c.thickness)) bad("thickness", NON_NEGATIVE);
    if (!(c.gluePerM2 >= 0) || !Number.isFinite(c.gluePerM2)) bad("gluePerM2", NON_NEGATIVE);
    if (!(c.bagKg > 0 && Number.isFinite(c.bagKg))) bad("bagKg", POSITIVE);
    if (!(c.packKg > 0 && Number.isFinite(c.packKg))) bad("packKg", POSITIVE);
  }
  if (t.pattern === "herringbone" && t.a === t.b) {
    out.push({ scope: "tiles", surface, msg: { key: "errors.herringboneRect" } });
  }
  return out;
}

export function validate(p: Project): Issue[] {
  const shape = shapeIssues(p);
  return [
    ...shape,
    ...(shape.length ? [] : wallIssues(p)),
    ...tileIssues("wall", p.wallTiles),
    ...tileIssues("floor", p.floorTiles),
  ];
}
