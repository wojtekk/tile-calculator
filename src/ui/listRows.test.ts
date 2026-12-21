import i18n from "i18next";
import { describe, expect, it } from "vitest";
import { surfaceReport } from "../engine/areas";
import { defaultProject } from "../engine/defaults";
import { newOpening } from "../engine/openings";
import type { Opening, Project } from "../engine/types";
import { makeFmt } from "../i18n/format";
import { listRows } from "./listRows";

/** Rect project whose wall A is 300 wide with the given tile height and openings. */
function rectWith(tileHeight: number, roomHeight: number, openings: Opening[]): Project {
  const p = defaultProject();
  p.shape = { kind: "rect", dims: { A: 300, B: 260 }, rotation: 0, roomHeight };
  p.walls = Object.fromEntries(["A", "B", "C", "D"].map(id =>
    [id, { tiled: true, tileHeight, customHeight: false, openings: id === "A" ? openings : [] }]));
  return p;
}
const zone = (over: Partial<Opening>): Opening => ({ ...newOpening("zone", "D"), ...over });
const rows = (p: Project) => listRows(surfaceReport(p), i18n.t.bind(i18n), makeFmt("pl", "PLN"));

describe("listRows", () => {
  it("renders the default project like the mockup", () => {
    const r = rows(defaultProject());
    expect(r[0]).toEqual({ kind: "wall", name: "Ściana A", size: "178 × 232", area: "4,13" });
    expect(r).toContainEqual({ kind: "sub", name: "− okno", size: "83 × 71", area: "−0,59" });
    expect(r).toContainEqual({ kind: "sub", name: "+ ościeże (okno)", size: "2 × 71 × 18 + 83 × 18 + 83 × 18", area: "+0,55" });
    expect(r).toContainEqual({ kind: "sub", name: "netto", size: "", area: "4,09" });
    expect(r.slice(-3)).toEqual([
      { kind: "sum", name: "Ściany razem", size: "", area: "19,89" },
      { kind: "wall", name: "Podłoga", size: "178 × 283 (obrys)", area: "4,66" },
      { kind: "sum", name: "Razem", size: "", area: "24,55" },
    ]);
  });

  it("in English the net row has a decimal point", async () => {
    await i18n.changeLanguage("en");
    const r = listRows(surfaceReport(defaultProject()), i18n.t.bind(i18n), makeFmt("en", "PLN"));
    expect(r).toContainEqual({ kind: "sub", name: "net", size: "", area: "4.09" });
    expect(r.at(-1)).toMatchObject({ kind: "sum", area: "24.55" });
  });

  it("door elsewhere on a wall with a zone shows only the tiled part and rows sum to netto", () => {
    const d = { ...newOpening("door", "D"), width: 80, height: 200, offset: 150 };
    const z = zone({ width: 100, height: 200, offset: 0 });
    const r = rows(rectWith(120, 300, [d, z]));
    expect(r).toContainEqual({ kind: "sub", name: "− drzwi", size: "80 × 120", area: "−0,96" });
    expect(r).toContainEqual({ kind: "sub", name: "+ strefa", size: "100 × 200", area: "+0,80" });
    expect(r).toContainEqual({ kind: "sub", name: "netto", size: "", area: "3,44" });
  });

  it("shows untiled walls as off", () => {
    const p = rectWith(240, 260, []);
    p.walls.B.tiled = false;
    expect(rows(p)).toContainEqual({ kind: "off", name: "Ściana B", size: "260 cm", area: "bez płytek" });
  });

  it("labels zones", () => {
    const r = rows(rectWith(120, 260, [
      zone({ width: 100, height: 200, offset: 0 }), zone({ width: 50, height: 50, sill: 50, tiled: false, offset: 200, revealDepth: 5, tiledReveal: true })]));
    expect(r).toContainEqual({ kind: "sub", name: "+ strefa", size: "100 × 200", area: "+0,80" });
    expect(r).toContainEqual({ kind: "sub", name: "− strefa", size: "50 × 50", area: "−0,25" });
    expect(r.some(x => x.name === "+ ościeże (strefa)")).toBe(true);
  });
});
