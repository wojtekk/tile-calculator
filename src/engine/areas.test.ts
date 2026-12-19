import { describe, expect, it } from "vitest";
import { listRows, surfaceReport } from "./areas";
import { defaultProject } from "./defaults";
import { newOpening } from "./openings";
import type { Opening, Project } from "./types";

/** Rect project whose wall A is 300 wide with the given tile height and openings. */
function rectWith(tileHeight: number, roomHeight: number, openings: Opening[]): Project {
  const p = defaultProject();
  p.shape = { kind: "rect", dims: { A: 300, B: 260 }, rotation: 0, roomHeight };
  p.walls = Object.fromEntries(["A", "B", "C", "D"].map(id =>
    [id, { tiled: true, tileHeight, customHeight: false, openings: id === "A" ? openings : [] }]));
  return p;
}
const win = (over: Partial<Opening>): Opening => ({ ...newOpening("window", "D"), ...over });
const wallA = (p: Project) => surfaceReport(p).walls[0];

describe("surfaceReport", () => {
  it("matches the default project", () => {
    const r = surfaceReport(defaultProject());
    expect(r.wallsNet).toBe(198929);
    expect(r.floor).toBe(46564);
    expect(r.floorBox).toEqual({ w: 178, h: 283 });
    const a = r.walls.find(w => w.id === "A")!;
    expect(a).toMatchObject({ gross: 41296, revealArea: 5544, net: 40947, length: 178, tiled: true, tileHeight: 232 });
    expect(a.cuts[0].area).toBe(5893);
    const e = r.walls.find(w => w.id === "E")!;
    expect(e.cuts[0].area).toBe(14626);
    expect(e.strips).toEqual([]);
  });

  it("window partly below tile height: cut is clipped, sill strip and side strips, no top", () => {
    const w = wallA(rectWith(200, 260, [win({ width: 100, height: 120, sill: 100, revealDepth: 15, offset: 0 })]));
    expect(w.cuts[0]).toMatchObject({ height: 100, width: 100, sill: 100, area: 10000 });
    const id = w.cuts[0].openingId;
    expect(w.strips).toEqual([
      { openingId: id, kind: "side", length: 100, depth: 15 },
      { openingId: id, kind: "side", length: 100, depth: 15 },
      { openingId: id, kind: "sill", length: 100, depth: 15 },
    ]);
    expect(w.revealArea).toBe(4500);
  });

  it("opening entirely above the tiles gives no cut and no strips", () => {
    const w = wallA(rectWith(200, 260, [win({ sill: 200, height: 50, revealDepth: 15 })]));
    expect(w.cuts).toEqual([]);
    expect(w.strips).toEqual([]);
    expect(w.net).toBe(w.gross);
  });

  it("top strip exists when the window top is exactly at tile height, not 0.1 cm above", () => {
    const at = wallA(rectWith(200, 260, [win({ width: 100, height: 100, sill: 100, revealDepth: 15 })]));
    expect(at.strips.map(s => s.kind)).toEqual(["side", "side", "sill", "top"]);
    const over = wallA(rectWith(200, 260, [win({ width: 100, height: 100.1, sill: 100, revealDepth: 15 })]));
    expect(over.strips.map(s => s.kind)).toEqual(["side", "side", "sill"]);
  });

  it("door has no sill strip but gets side and top strips when revealed", () => {
    const d = { ...newOpening("door", "D"), width: 80, height: 200, revealDepth: 10, tiledReveal: true };
    const w = wallA(rectWith(240, 260, [d]));
    expect(w.strips.map(s => s.kind)).toEqual(["side", "side", "top"]);
  });

  it("no strips without tiledReveal or depth", () => {
    expect(wallA(rectWith(240, 260, [win({ revealDepth: 10, tiledReveal: false })])).strips).toEqual([]);
    expect(wallA(rectWith(240, 260, [win({ revealDepth: 0, tiledReveal: true })])).strips).toEqual([]);
  });

  it("door 80 x 200 on a 300 x 240 wall", () => {
    const d = { ...newOpening("door", "D"), width: 80, height: 200, revealDepth: 0 };
    expect(wallA(rectWith(240, 260, [d])).net).toBe(72000 - 16000);
  });

  it("untiled wall has net 0 and is excluded from the sum", () => {
    const p = rectWith(240, 260, []);
    p.walls.A.tiled = false;
    const r = surfaceReport(p);
    expect(r.walls[0]).toMatchObject({ tiled: false, net: 0 });
    expect(r.wallsNet).toBe(260 * 240 * 2 + 300 * 240);
  });
});

const zone = (over: Partial<Opening>): Opening => ({ ...newOpening("zone", "D"), ...over });

describe("surfaceReport: zones", () => {
  it("tiled zone above tileHeight adds the area over tileHeight, no strips at depth 0", () => {
    const w = wallA(rectWith(120, 260, [zone({ width: 100, height: 200 })]));
    expect(w.net).toBe(300 * 120 + 100 * 80);
    expect(w.hasTiles).toBe(true);
    expect(w.zones).toHaveLength(1);
    expect(w.cuts).toEqual([]);
    expect(w.strips).toEqual([]);
  });

  it("tiled zone on an untiled wall counts only the zone", () => {
    const p = rectWith(120, 260, [zone({ width: 100, height: 200 })]);
    p.walls.A.tiled = false;
    const w = wallA(p);
    expect(w).toMatchObject({ net: 100 * 200, hasTiles: true, tiled: false });
  });

  it("untiled wall without zones: net 0, hasTiles false", () => {
    const p = rectWith(120, 260, []);
    p.walls.A.tiled = false;
    expect(wallA(p)).toMatchObject({ net: 0, hasTiles: false, zones: [], cuts: [] });
  });

  it("untiled zone is a cut of type zone", () => {
    const w = wallA(rectWith(232, 260, [zone({ width: 100, height: 200, tiled: false })]));
    expect(w.cuts).toHaveLength(1);
    expect(w.cuts[0]).toMatchObject({ type: "zone", area: 100 * 200 });
    expect(w.zones).toEqual([]);
    expect(w.net).toBe(300 * 232 - 100 * 200);
  });

  it("tiled zone with depth: sides, top and sill strips", () => {
    const w = wallA(rectWith(120, 260, [zone({ width: 100, height: 100, sill: 50, revealDepth: 10, tiledReveal: false })]));
    const id = w.zones[0].openingId;
    expect(w.strips).toEqual([
      { openingId: id, kind: "side", length: 100, depth: 10 },
      { openingId: id, kind: "side", length: 100, depth: 10 },
      { openingId: id, kind: "top", length: 100, depth: 10 },
      { openingId: id, kind: "sill", length: 100, depth: 10 },
    ]);
    expect(w.revealArea).toBe(100 * 10 * 2 + 100 * 10 + 100 * 10);
  });

  it("no sill strip at sill 0, no top strip at the room height", () => {
    const w = wallA(rectWith(120, 260, [zone({ width: 100, height: 260, sill: 0, revealDepth: 10 })]));
    expect(w.strips.map(s => s.kind)).toEqual(["side", "side"]);
  });

  it("untiled zone gets a sill strip when sill > 0", () => {
    const w = wallA(rectWith(232, 260, [zone({ width: 100, height: 100, sill: 50, tiled: false, revealDepth: 10, tiledReveal: true })]));
    expect(w.strips.map(s => s.kind)).toEqual(["side", "side", "sill", "top"]);
  });

  it("door overlapping a tiled zone is subtracted from it, once", () => {
    const d = { ...newOpening("door", "D"), width: 80, height: 200, offset: 0 };
    const z = zone({ width: 100, height: 200, offset: 0 });
    const w = wallA(rectWith(120, 260, [d, z]));
    expect(w.net).toBe(300 * 120 + 100 * 80 - 80 * 200);
  });

  it("door elsewhere on a wall with a zone shows only the tiled part and rows sum to netto", () => {
    const d = { ...newOpening("door", "D"), width: 80, height: 200, offset: 150 };
    const z = zone({ width: 100, height: 200, offset: 0 });
    const r = surfaceReport(rectWith(120, 300, [d, z]));
    const rows = listRows(r);
    expect(r.walls[0].cuts[0].area).toBe(80 * 120);
    expect(rows).toContainEqual({ kind: "sub", name: "− drzwi", size: "80 × 120", area: "−0,96" });
    expect(rows).toContainEqual({ kind: "sub", name: "+ strefa", size: "100 × 200", area: "+0,80" });
    expect(rows).toContainEqual({ kind: "sub", name: "netto", size: "", area: "3,44" });
    expect(r.walls[0].net).toBeCloseTo(300 * 120 + 100 * 80 - 80 * 120, 5);
  });

  it("two overlapping tiled zones: area of the union", () => {
    const w = wallA(rectWith(0.1, 260, [zone({ width: 100, height: 200, offset: 0 }), zone({ width: 100, height: 200, offset: 50 })]));
    expect(w.net).toBeCloseTo(150 * 200 + 300 * 0.1 - 150 * 0.1, 5);
  });
});

describe("listRows", () => {
  it("renders the default project like the mockup", () => {
    const rows = listRows(surfaceReport(defaultProject()));
    expect(rows[0]).toEqual({ kind: "wall", name: "Ściana A", size: "178 × 232", area: "4,13" });
    expect(rows).toContainEqual({ kind: "sub", name: "− okno", size: "83 × 71", area: "−0,59" });
    expect(rows).toContainEqual({ kind: "sub", name: "+ ościeże (okno)", size: "2 × 71 × 18 + 83 × 18 + 83 × 18", area: "+0,55" });
    expect(rows).toContainEqual({ kind: "sub", name: "netto", size: "", area: "4,09" });
    expect(rows.slice(-3)).toEqual([
      { kind: "sum", name: "Ściany razem", size: "", area: "19,89" },
      { kind: "wall", name: "Podłoga", size: "178 × 283 (obrys)", area: "4,66" },
      { kind: "sum", name: "Razem", size: "", area: "24,55" },
    ]);
  });

  it("shows untiled walls as off", () => {
    const p = rectWith(240, 260, []);
    p.walls.B.tiled = false;
    expect(listRows(surfaceReport(p))).toContainEqual({ kind: "off", name: "Ściana B", size: "260 cm", area: "bez płytek" });
  });

  it("labels zones", () => {
    const rows = listRows(surfaceReport(rectWith(120, 260, [
      zone({ width: 100, height: 200, offset: 0 }), zone({ width: 50, height: 50, sill: 50, tiled: false, offset: 200, revealDepth: 5, tiledReveal: true })])));
    expect(rows).toContainEqual({ kind: "sub", name: "+ strefa", size: "100 × 200", area: "+0,80" });
    expect(rows).toContainEqual({ kind: "sub", name: "− strefa", size: "50 × 50", area: "−0,25" });
    expect(rows.some(r => r.name === "+ ościeże (strefa)")).toBe(true);
  });
});
