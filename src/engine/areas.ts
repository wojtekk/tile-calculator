import type { MultiPoly, Opening, Project, WallId } from "./types";
import { bboxOf, floorArea, neighbours, outline, wallSegments } from "./shape";
import { isCutting, openingX } from "./openings";
import { area, intersect, rect, union } from "./geom";
import { wallRegion } from "./regions";
import { m2, round1 } from "./format";

export interface RevealStrip { openingId: string; kind: "side" | "top" | "sill"; length: number; depth: number }
export interface OpeningCut { openingId: string; type: Opening["type"]; x: number; sill: number; width: number; height: number; area: number;
  /** Height of the part that removes tiles (area / width); equals `height` unless a wall with zones clips the cut. */
  tiledHeight: number }
/** `tiled` is the wall switch; `hasTiles` = `tiled` or at least one tiled zone. `zones` are tiled zones clipped to the wall
 *  and room height (their `area` is what they add beyond the base); `cuts` hold only cutting elements. */
export interface WallSurface { id: WallId; length: number; tiled: boolean; hasTiles: boolean; tileHeight: number; gross: number;
  cuts: OpeningCut[]; zones: OpeningCut[]; strips: RevealStrip[]; revealArea: number; net: number }
export interface SurfaceReport { walls: WallSurface[]; wallsNet: number; floor: number; floorBox: { w: number; h: number } }
export interface ListRow { kind: "wall" | "sub" | "off" | "sum"; name: string; size: string; area: string }

export function surfaceReport(p: Project): SurfaceReport {
  const roomHeight = p.shape.roomHeight;
  const walls: WallSurface[] = wallSegments(p.shape).map(seg => {
    const ws = p.walls[seg.id];
    const gross = seg.length * ws.tileHeight;
    const [left] = neighbours(p.shape, seg.id);
    const zones: OpeningCut[] = [];
    const strips: RevealStrip[] = [];
    const stripsOf = (o: Opening, hIn: number, top: number, topLimit: number, sillStrip: boolean): void => {
      if (!(o.tiledReveal && o.revealDepth > 0)) return;
      const depth = o.revealDepth;
      strips.push({ openingId: o.id, kind: "side", length: hIn, depth }, { openingId: o.id, kind: "side", length: hIn, depth });
      if (sillStrip) strips.push({ openingId: o.id, kind: "sill", length: o.width, depth });
      if (top <= topLimit) strips.push({ openingId: o.id, kind: "top", length: o.width, depth });
    };

    for (const o of ws.openings) {
      if (o.type !== "zone" || isCutting(o)) continue;
      const top = round1(o.sill + o.height);
      const hIn = Math.min(top, roomHeight) - o.sill;
      const x = openingX(o, seg.length, left);
      const x0 = Math.max(0, x), width = Math.min(seg.length, x + o.width) - x0;
      if (hIn <= 0 || width <= 0) continue;
      const overBase = ws.tiled ? Math.max(0, Math.min(top, ws.tileHeight) - o.sill) : 0;
      zones.push({ openingId: o.id, type: "zone", x: x0, sill: o.sill, width, height: hIn, area: width * (hIn - overBase), tiledHeight: hIn });
      if (o.revealDepth > 0) {
        const depth = o.revealDepth;
        strips.push({ openingId: o.id, kind: "side", length: hIn, depth }, { openingId: o.id, kind: "side", length: hIn, depth });
        if (top < roomHeight) strips.push({ openingId: o.id, kind: "top", length: width, depth });
        if (o.sill > 0) strips.push({ openingId: o.id, kind: "sill", length: width, depth });
      }
    }

    const hasTiles = ws.tiled || zones.length > 0;
    const base = { id: seg.id, length: seg.length, tiled: ws.tiled, hasTiles, tileHeight: ws.tileHeight };
    if (!hasTiles) return { ...base, gross, cuts: [], zones: [], strips: [], revealArea: 0, net: 0 };

    // With tiled zones a cut can reach above tileHeight (it may cut a zone there).
    const cutTop = zones.length > 0 ? roomHeight : ws.tileHeight;
    let tiledUnion: MultiPoly = ws.tiled ? [rect(0, 0, seg.length, ws.tileHeight)] : [];
    for (const z of zones) tiledUnion = union(tiledUnion, [rect(z.x, z.sill, z.width, z.height)]);
    const cuts: OpeningCut[] = [];
    for (const o of ws.openings) {
      if (!isCutting(o)) continue;
      const top = round1(o.sill + o.height);
      const hIn = Math.min(top, cutTop) - o.sill;
      if (hIn <= 0) continue;
      const x = openingX(o, seg.length, left);
      // With zones only the part overlapping tiled surface (base or zones) is actually removed.
      const cutArea = zones.length > 0 ? area(intersect(tiledUnion, rect(x, o.sill, o.width, hIn))) : o.width * hIn;
      cuts.push({ openingId: o.id, type: o.type, x, sill: o.sill, width: o.width, height: hIn, area: cutArea,
        tiledHeight: zones.length > 0 ? cutArea / o.width : hIn });
      const hTile = Math.min(top, ws.tileHeight) - o.sill;
      if (!ws.tiled || hTile <= 0) continue;
      stripsOf(o, hTile, top, ws.tileHeight, o.type === "window" || (o.type === "zone" && o.sill > 0));
    }
    const revealArea = strips.reduce((sum, r) => sum + r.length * r.depth, 0);
    const surface: WallSurface = { ...base, gross, cuts, zones, strips, revealArea, net: 0 };
    if (zones.length === 0) {
      surface.net = gross - cuts.reduce((sum, c) => sum + c.area, 0) + revealArea;
    } else {
      surface.net = area(wallRegion(surface)) + revealArea;
    }
    return surface;
  });
  const box = bboxOf(outline(p.shape));
  return {
    walls,
    wallsNet: walls.reduce((s, w) => s + w.net, 0),
    floor: floorArea(p.shape),
    floorBox: { w: box.w, h: box.h },
  };
}

const num = (v: number): string => String(round1(v)).replace(".", ",");

export function listRows(r: SurfaceReport): ListRow[] {
  const rows: ListRow[] = [];
  const stripRow = (w: WallSurface, id: string, label: string): void => {
    const mine = w.strips.filter(s => s.openingId === id);
    if (mine.length === 0) return;
    const sides = mine.filter(s => s.kind === "side");
    const parts = [
      ...(sides.length ? [`${sides.length} × ${num(sides[0].length)} × ${num(sides[0].depth)}`] : []),
      ...mine.filter(s => s.kind !== "side").map(s => `${num(s.length)} × ${num(s.depth)}`),
    ];
    const area = mine.reduce((s, x) => s + x.length * x.depth, 0);
    rows.push({ kind: "sub", name: `+ ościeże (${label})`, size: parts.join(" + "), area: "+" + m2(area) });
  };
  for (const w of r.walls) {
    if (!w.tiled) {
      rows.push({ kind: "off", name: `Ściana ${w.id}`, size: `${num(w.length)} cm`, area: "bez płytek" });
      if (!w.hasTiles) continue;
    } else {
      rows.push({ kind: "wall", name: `Ściana ${w.id}`, size: `${num(w.length)} × ${num(w.tileHeight)}`, area: m2(w.gross) });
    }
    for (const z of w.zones) {
      rows.push({ kind: "sub", name: "+ strefa", size: `${num(z.width)} × ${num(z.height)}`, area: "+" + m2(z.area) });
      stripRow(w, z.openingId, "strefa");
    }
    for (const c of w.cuts) {
      const label = c.type === "door" ? "drzwi" : c.type === "window" ? "okno" : "strefa";
      rows.push({ kind: "sub", name: `− ${label}`, size: `${num(c.width)} × ${num(c.tiledHeight)}`, area: "−" + m2(c.area) });
      stripRow(w, c.openingId, label);
    }
    if (w.net !== w.gross || !w.tiled) rows.push({ kind: "sub", name: "netto", size: "", area: m2(w.net) });
  }
  rows.push({ kind: "sum", name: "Ściany razem", size: "", area: m2(r.wallsNet) });
  rows.push({ kind: "wall", name: "Podłoga", size: `${num(r.floorBox.w)} × ${num(r.floorBox.h)} (obrys)`, area: m2(r.floor) });
  rows.push({ kind: "sum", name: "Razem", size: "", area: m2(r.wallsNet + r.floor) });
  return rows;
}
