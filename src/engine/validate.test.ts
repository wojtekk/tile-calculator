import { describe, expect, it } from "vitest";
import { defaultProject } from "./defaults";
import { isCutting, newOpening, openingX } from "./openings";
import { validate } from "./validate";
import type { Opening, Project } from "./types";

const win = (over: Partial<Opening>): Opening => ({ ...newOpening("window", "F"), ...over });
const withA = (openings: Opening[]): Project => {
  const p = defaultProject();
  p.walls.A.openings = openings;
  return p;
};
const OUT = "Otwór wychodzi poza ścianę.";
const OVERLAP = "Otwory na tej ścianie nachodzą na siebie.";

describe("openingX", () => {
  it("uses offset from the left wall, mirrors otherwise", () => {
    const p = defaultProject();
    expect(openingX(p.walls.A.openings[0], 178, "F")).toBe(58);
    expect(openingX(p.walls.E.openings[0], 148, "D")).toBe(77);
  });
});

describe("newOpening", () => {
  it("creates door and window defaults", () => {
    const d = newOpening("door", "B");
    expect(d).toMatchObject({ type: "door", width: 80, height: 200, sill: 0, tiledReveal: false,
      offset: 0, revealDepth: 0, fromWall: "B" });
    const w = newOpening("window", "B");
    expect(w).toMatchObject({ type: "window", width: 90, height: 120, sill: 90, tiledReveal: true });
    expect(w.id).not.toBe(d.id);
  });

  it("creates zone defaults", () => {
    expect(newOpening("zone", "B")).toMatchObject({ type: "zone", width: 90, height: 200, sill: 0, tiled: true,
      revealDepth: 0, tiledReveal: true, offset: 0, fromWall: "B" });
  });

  it("isCutting: doors, windows and untiled zones cut; tiled zones do not", () => {
    expect([newOpening("door", "F"), newOpening("window", "F"), newOpening("zone", "F"),
      { ...newOpening("zone", "F"), tiled: false }].map(isCutting)).toEqual([true, true, false, true]);
  });
});

describe("validate", () => {
  it("default project has no issues", () => {
    expect(validate(defaultProject())).toEqual([]);
  });

  it("flags opening outside the wall", () => {
    const issues = validate(withA([win({ width: 83, offset: 100 })]));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ scope: "wall", wallId: "A", message: OUT });
  });

  const zone = (over: Partial<Opening>): Opening => ({ ...newOpening("zone", "F"), ...over });
  const TOP = "Strefa wychodzi ponad wysokość pomieszczenia.";

  it("flags a zone sticking out of the wall length", () => {
    const issues = validate(withA([zone({ width: 83, offset: 100 })]));
    expect(issues.map(i => i.message)).toEqual([OUT]);
  });

  it("flags a zone whose top edge is above room height", () => {
    const h = defaultProject().shape.roomHeight;
    const issues = validate(withA([zone({ sill: 10, height: h })]));
    expect(issues.map(i => i.message)).toEqual([TOP]);
    expect(issues[0]).toMatchObject({ scope: "wall", wallId: "A" });
  });

  it("tiled zone may overlap window, door and another tiled zone", () => {
    const issues = validate(withA([
      win({ width: 60, offset: 10 }),
      { ...newOpening("door", "F"), width: 60, offset: 80 },
      zone({ width: 100, offset: 5, sill: 0, height: 150 }),
      zone({ width: 100, offset: 20, sill: 0, height: 150 }),
    ]));
    expect(issues.filter(i => i.message === OVERLAP)).toEqual([]);
    expect(issues).toEqual([]);
  });

  it("untiled zone overlapping a window is an overlap", () => {
    const issues = validate(withA([win({ width: 60, offset: 10 }), zone({ tiled: false, width: 60, offset: 10, sill: 90, height: 50 })]));
    expect(issues.map(i => i.message)).toEqual([OVERLAP, OVERLAP]);
  });

  it("two overlapping windows still overlap", () => {
    const issues = validate(withA([win({ width: 60, offset: 10 }), win({ width: 60, offset: 30 })]));
    expect(issues.map(i => i.message)).toEqual([OVERLAP, OVERLAP]);
  });

  it("flags opening above room height", () => {
    const issues = validate(withA([win({ sill: 200, height: 100 })]));
    expect(issues.map(i => i.message)).toEqual([OUT]);
  });

  it("flags overlapping openings on both", () => {
    const a = win({ id: "a", width: 83, offset: 0 }), b = win({ id: "b", width: 50, offset: 50 });
    const issues = validate(withA([a, b]));
    expect(issues).toHaveLength(2);
    expect(issues.every(i => i.message === OVERLAP)).toBe(true);
    expect(issues.map(i => i.openingId).sort()).toEqual(["a", "b"]);
  });

  it("accepts touching openings and opening up to wall end", () => {
    expect(validate(withA([win({ id: "a", width: 83, offset: 0 }), win({ id: "b", width: 67, offset: 83 })])))
      .toEqual([]);
    expect(validate(withA([win({ width: 78, offset: 100 })]))).toEqual([]);
  });

  it("accepts opening exactly at room height", () => {
    expect(validate(withA([win({ sill: 149, height: 120 })]))).toEqual([]);
  });

  it("does not overlap openings at different heights", () => {
    expect(validate(withA([win({ id: "a", sill: 0, height: 50, offset: 0 }),
      win({ id: "b", sill: 60, height: 50, offset: 0 })]))).toEqual([]);
  });

  it("validates openings on untiled walls too", () => {
    const p = withA([win({ width: 83, offset: 100 })]);
    p.walls.A.tiled = false;
    expect(validate(p).map(i => i.message)).toEqual([OUT]);
  });

  it("flags L notch too large", () => {
    const p = defaultProject();
    p.shape.dims.C = 178;
    const issues = validate(p);
    expect(issues).toEqual([{ scope: "shape", field: "C", message: "Wcięcie musi być mniejsze od obrysu." }]);
  });

  it("flags T stem outside beam", () => {
    const p = defaultProject();
    p.shape = { kind: "T", dims: { A: 320, B: 260, E: 120, D: 110, G: 250 }, rotation: 0, roomHeight: 269 };
    p.walls = Object.fromEntries(Object.keys(p.walls).map(k => [k, { tiled: true, tileHeight: 232, customHeight: false, openings: [] }]));
    const issues = validate(p);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ scope: "shape", message: "Trzon musi mieścić się w belce." });
  });

  it("flags non-positive dims and skips segment checks", () => {
    const p = defaultProject();
    p.shape.dims.A = 0;
    const issues = validate(p);
    expect(issues).toEqual([{ scope: "shape", field: "A", message: "Wymiar musi być większy od zera." }]);
  });

  it("flags room height <= 0", () => {
    const p = defaultProject();
    p.shape.roomHeight = 0;
    expect(validate(p)).toContainEqual({ scope: "shape", field: "roomHeight", message: "Wymiar musi być większy od zera." });
  });

  it("flags tile height above room height on tiled walls only", () => {
    const p = defaultProject();
    p.walls.B.tileHeight = 300;
    const issues = validate(p);
    expect(issues).toEqual([{ scope: "wall", wallId: "B", field: "tileHeight",
      message: "Wysokość płytek nie może przekraczać wysokości pomieszczenia." }]);
    p.walls.B.tiled = false;
    expect(validate(p)).toEqual([]);
  });

  it("flags herringbone with square tile", () => {
    const p = defaultProject();
    p.wallTiles.pattern = "herringbone";
    expect(validate(p)).toEqual([{ scope: "tiles", surface: "wall", message: "Jodełka wymaga płytki prostokątnej." }]);
  });

  it("flags tile dims <= 0 and negative grout", () => {
    const p = defaultProject();
    p.floorTiles.a = 0;
    p.floorTiles.grout = -1;
    const issues = validate(p);
    expect(issues).toHaveLength(2);
    expect(issues.every(i => i.scope === "tiles" && i.surface === "floor"
      && i.message === "Wymiar musi być większy od zera.")).toBe(true);
    expect(issues.map(i => i.field).sort()).toEqual(["a", "grout"]);
  });
});

describe("tile settings validation (chem, waste, pack)", () => {
  const fields = (mut: (p: Project) => void) => {
    const p = defaultProject();
    mut(p);
    return validate(p).filter(i => i.scope === "tiles" && i.surface === "wall").map(i => i.field);
  };
  it("default project has none", () => expect(fields(() => {})).toEqual([]));
  it("flags non-positive or non-finite bag/pack weights", () => {
    expect(fields(p => { p.wallTiles.chem.bagKg = 0; })).toEqual(["bagKg"]);
    expect(fields(p => { p.wallTiles.chem.packKg = -1; })).toEqual(["packKg"]);
    expect(fields(p => { p.wallTiles.chem.bagKg = Infinity; })).toEqual(["bagKg"]);
    expect(fields(p => { p.wallTiles.chem.bagKg = NaN; })).toEqual(["bagKg"]);
  });
  it("ignores chem fields when glue and grout are off", () => {
    expect(fields(p => { p.wallTiles.chem.on = false; p.wallTiles.chem.bagKg = 0; })).toEqual([]);
  });
  it("flags thickness, glue, waste, breakage and perPack", () => {
    expect(fields(p => { p.wallTiles.chem.thickness = -1; })).toEqual(["thickness"]);
    expect(fields(p => { p.wallTiles.chem.gluePerM2 = NaN; })).toEqual(["gluePerM2"]);
    expect(fields(p => { p.wallTiles.wastePct = -5; })).toEqual(["wastePct"]);
    expect(fields(p => { p.wallTiles.breakagePct = NaN; })).toEqual(["breakagePct"]);
    expect(fields(p => { p.wallTiles.perPack = 0; })).toEqual(["perPack"]);
    expect(fields(p => { p.wallTiles.perPack = null; })).toEqual([]);
  });
  it("flags a negative cut margin, accepts zero", () => {
    expect(fields(p => { p.wallTiles.cutMargin = -1; })).toEqual(["cutMargin"]);
    expect(fields(p => { p.wallTiles.cutMargin = 0; })).toEqual([]);
  });
  it("flags infinite tile size", () => {
    expect(fields(p => { p.wallTiles.a = Infinity; })).toEqual(["a"]);
  });
});
