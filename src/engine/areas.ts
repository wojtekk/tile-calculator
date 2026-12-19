import type { Opening, Project, WallId } from "./types";
import { bboxOf, floorArea, neighbours, outline, wallSegments } from "./shape";
import { openingX } from "./openings";
import { m2, round1 } from "./format";

export interface RevealStrip { openingId: string; kind: "side" | "top" | "sill"; length: number; depth: number }
export interface OpeningCut { openingId: string; type: Opening["type"]; x: number; sill: number; width: number; height: number; area: number }
export interface WallSurface { id: WallId; length: number; tiled: boolean; tileHeight: number; gross: number;
  cuts: OpeningCut[]; strips: RevealStrip[]; revealArea: number; net: number }
export interface SurfaceReport { walls: WallSurface[]; wallsNet: number; floor: number; floorBox: { w: number; h: number } }
export interface ListRow { kind: "wall" | "sub" | "off" | "sum"; name: string; size: string; area: string }

export function surfaceReport(p: Project): SurfaceReport {
  const walls: WallSurface[] = wallSegments(p.shape).map(seg => {
    const ws = p.walls[seg.id];
    const gross = seg.length * ws.tileHeight;
    const base = { id: seg.id, length: seg.length, tiled: ws.tiled, tileHeight: ws.tileHeight };
    if (!ws.tiled) return { ...base, gross, cuts: [], strips: [], revealArea: 0, net: 0 };

    const [left] = neighbours(p.shape, seg.id);
    const cuts: OpeningCut[] = [];
    const strips: RevealStrip[] = [];
    for (const o of ws.openings) {
      const top = round1(o.sill + o.height);
      const hIn = Math.min(top, ws.tileHeight) - o.sill;
      if (hIn <= 0) continue;
      cuts.push({ openingId: o.id, type: o.type, x: openingX(o, seg.length, left), sill: o.sill,
        width: o.width, height: hIn, area: o.width * hIn });
      if (!(o.tiledReveal && o.revealDepth > 0)) continue;
      const depth = o.revealDepth;
      strips.push({ openingId: o.id, kind: "side", length: hIn, depth }, { openingId: o.id, kind: "side", length: hIn, depth });
      if (o.type === "window") strips.push({ openingId: o.id, kind: "sill", length: o.width, depth });
      if (top <= ws.tileHeight) strips.push({ openingId: o.id, kind: "top", length: o.width, depth });
    }
    const cutArea = cuts.reduce((s, c) => s + c.area, 0);
    const revealArea = strips.reduce((s, r) => s + r.length * r.depth, 0);
    return { ...base, gross, cuts, strips, revealArea, net: gross - cutArea + revealArea };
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
  for (const w of r.walls) {
    if (!w.tiled) {
      rows.push({ kind: "off", name: `Ściana ${w.id}`, size: `${num(w.length)} cm`, area: "bez płytek" });
      continue;
    }
    rows.push({ kind: "wall", name: `Ściana ${w.id}`, size: `${num(w.length)} × ${num(w.tileHeight)}`, area: m2(w.gross) });
    for (const c of w.cuts) {
      const label = c.type === "door" ? "drzwi" : "okno";
      rows.push({ kind: "sub", name: `− ${label}`, size: `${num(c.width)} × ${num(c.height)}`, area: "−" + m2(c.area) });
      const mine = w.strips.filter(s => s.openingId === c.openingId);
      if (mine.length === 0) continue;
      const sides = mine.filter(s => s.kind === "side");
      const parts = [
        ...(sides.length ? [`${sides.length} × ${num(sides[0].length)} × ${num(sides[0].depth)}`] : []),
        ...mine.filter(s => s.kind !== "side").map(s => `${num(s.length)} × ${num(s.depth)}`),
      ];
      const area = mine.reduce((s, x) => s + x.length * x.depth, 0);
      rows.push({ kind: "sub", name: `+ ościeże (${label})`, size: parts.join(" + "), area: "+" + m2(area) });
    }
    if (w.net !== w.gross) rows.push({ kind: "sub", name: "netto", size: "", area: m2(w.net) });
  }
  rows.push({ kind: "sum", name: "Ściany razem", size: "", area: m2(r.wallsNet) });
  rows.push({ kind: "wall", name: "Podłoga", size: `${num(r.floorBox.w)} × ${num(r.floorBox.h)} (obrys)`, area: m2(r.floor) });
  rows.push({ kind: "sum", name: "Razem", size: "", area: m2(r.wallsNet + r.floor) });
  return rows;
}
