import { describe, expect, test } from "vitest";
import { areaMethod } from "./areaMethod";
import { defaultProject, offRules } from "./defaults";
import { entryDoor } from "./entry";
import { bboxOf, wallIds } from "./shape";
import { layoutTiles, tileDims } from "./layout";
import { floorRegion } from "./regions";
import type { Project } from "./types";
import { newOpening } from "./openings";
import type { EntryDoor } from "./layout/rules";
import { appliedRules, computeLayout, computeResults } from "./results";

describe("computeResults", () => {
  const p = defaultProject();
  const r = computeResults(p, computeLayout(p));

  test("domyślny projekt: ściany", () => {
    if (!r.walls.ok) throw new Error("walls not ok");
    expect(r.walls.netCm2).toBe(198929);
    expect(r.walls.revealTiles).toBe(3);
    expect(r.walls.layoutSum).toBe(r.walls.whole + r.walls.cut + 3);
    expect(r.walls.layoutTotal).toBe(Math.ceil(r.walls.layoutSum * 1.05));
    expect(r.walls.layoutTotal).toBeGreaterThanOrEqual(areaMethod(198929, { ...p.wallTiles, wastePct: 0 }));
    expect(r.walls.areaPcs).toBe(areaMethod(198929, p.wallTiles));
    expect(r.walls.diffPcs).toBe(r.walls.layoutTotal - r.walls.areaPcs);
    expect(r.walls.chem).not.toBeNull();
  });
  test("domyślny projekt: podłoga", () => {
    if (!r.floor.ok) throw new Error("floor not ok");
    expect(r.floor.netCm2).toBe(46564);
    expect(r.floor.revealTiles).toBe(0);
    expect(r.floor.layoutSum).toBe(r.floor.whole + r.floor.cut);
  });

  test("okno poza ścianą blokuje ściany, nie podłogę", () => {
    const q = defaultProject();
    q.walls.A.openings[0].width = 5000;
    const res = computeResults(q, computeLayout(q));
    expect(res.walls.ok).toBe(false);
    expect(res.floor.ok).toBe(true);
  });

  test("błąd kształtu blokuje obie powierzchnie", () => {
    const q = defaultProject();
    q.shape.dims.A = 0;
    const res = computeResults(q, computeLayout(q));
    expect(res.walls.ok).toBe(false);
    expect(res.floor.ok).toBe(false);
  });

  test("błąd płytek ścian nie blokuje podłogi (zero i NaN nie zawieszają)", () => {
    const q = defaultProject();
    q.wallTiles = { ...q.wallTiles, a: 0 };
    q.floorTiles = { ...q.floorTiles, b: NaN };
    const res = computeResults(q, computeLayout(q));
    expect(res.walls.ok).toBe(false);
    expect(res.floor.ok).toBe(false);
    const q2 = defaultProject();
    q2.wallTiles = { ...q2.wallTiles, a: 0 };
    const res2 = computeResults(q2, computeLayout(q2));
    expect(res2.walls.ok).toBe(false);
    expect(res2.floor.ok).toBe(true);
  });

  test("Review Focus 4: jodełka i kwadratowa płytka", () => {
    const q = defaultProject();
    q.wallTiles = { ...q.wallTiles, pattern: "herringbone" };
    const layout = computeLayout(q);
    expect(layout.walls).toEqual({});
    const res = computeResults(q, layout);
    expect(res.walls.ok).toBe(false);
    if (res.walls.ok) return;
    expect(res.walls.issues.map(i => i.message)).toContain("Jodełka wymaga płytki prostokątnej.");
    expect(res.floor.ok).toBe(true);
  });

  test("jodełka prostokątna liczy się z przyciętych kawałków", () => {
    const q = defaultProject();
    q.wallTiles = { ...q.wallTiles, a: 60, b: 20, pattern: "herringbone" };
    const layout = computeLayout(q);
    const res = computeResults(q, layout);
    if (!res.walls.ok) throw new Error("walls not ok");
    const pieces = Object.values(layout.walls).reduce((s, l) => s + l.pieces.length, 0);
    expect(res.walls.whole + res.walls.cut).toBe(pieces);
  });

  test("wąskie paski: ostrzeżenie tylko w układzie prostym", () => {
    const q = defaultProject();
    q.floorTiles = { ...q.floorTiles, a: 50, b: 50, start: "corner" };
    const layout = computeLayout(q);
    const res = computeResults(q, layout);
    if (!res.floor.ok) throw new Error("floor not ok");
    expect(res.floor.narrow).toBe(layout.floor!.narrow.length);
    if (res.floor.narrow > 0) {
      expect(res.floor.warnings).toEqual([`Wąskie paski przy krawędzi (${res.floor.narrow}). Spróbuj zmienić punkt startowy.`]);
    }
    const d = defaultProject();
    d.floorTiles = { ...d.floorTiles, pattern: "diamond" };
    const dr = computeResults(d, computeLayout(d));
    if (!dr.floor.ok) throw new Error("floor not ok");
    expect(dr.floor.narrow).toBe(0);
    expect(dr.floor.warnings).toEqual([]);
  });

  test("ściany bez płytek: ok, zero sztuk", () => {
    const q = defaultProject();
    for (const w of Object.values(q.walls)) w.tiled = false;
    const res = computeResults(q, computeLayout(q));
    if (!res.walls.ok) throw new Error("walls not ok");
    expect(res.walls.layoutTotal).toBe(0);
    expect(res.walls.diffPct).toBe(0);
  });

  test("Review Focus 5: mozaika 2 × 2 cm w < 1,5 s", () => {
    const q = defaultProject();
    q.wallTiles = { ...q.wallTiles, a: 2, b: 2, grout: 2 };
    q.floorTiles = { ...q.floorTiles, a: 2, b: 2, grout: 2 };
    const t0 = performance.now();
    const res = computeResults(q, computeLayout(q));
    const ms = performance.now() - t0;
    expect(res.walls.ok && res.floor.ok).toBe(true);
    expect(ms).toBeLessThan(1500);
  });

  test("ściana bez płytek ze strefą z płytkami ma layout i wchodzi do wyników", () => {
    const q = defaultProject();
    for (const w of Object.values(q.walls)) { w.tiled = false; w.openings = []; }
    const z = newOpening("zone", "A");
    q.walls.A.openings = [z];
    const lay = computeLayout(q);
    expect(lay.walls.A).toBeDefined();
    expect(lay.walls.B).toBeUndefined();
    const res = computeResults(q, lay);
    if (!res.walls.ok) throw new Error("walls not ok");
    expect(res.walls.netCm2).toBe(90 * 200);
    expect(res.walls.layoutTotal).toBeGreaterThan(0);
  });

  test("strefa z głębokością dodaje płytki ościeża", () => {
    const q = defaultProject();
    for (const w of Object.values(q.walls)) { w.tiled = false; w.openings = []; }
    q.walls.A.openings = [newOpening("zone", "A")];
    const base = computeResults(q, computeLayout(q));
    q.walls.A.openings[0].revealDepth = 10;
    const deep = computeResults(q, computeLayout(q));
    if (!base.walls.ok || !deep.walls.ok) throw new Error("walls not ok");
    expect(base.walls.revealTiles).toBe(0);
    expect(deep.walls.revealTiles).toBeGreaterThan(0);
  });
});

describe("layout rules in computeLayout", () => {
  const anchored = (p: Project, v: number, e: EntryDoor) => {
    const { w, h, g } = tileDims(p.floorTiles);
    const size = e.axis === "x" ? w : h;
    const d = (e.interiorPositive ? v : v + size) - e.line, period = size + g;
    const r = ((d % period) + period) % period;
    return Math.min(r, period - r);
  };
  const floorOrigin = (p: Project) => computeLayout(p).floor!.origin!;
  const key = (p: Project) => JSON.stringify(computeLayout(p).floor!.tiles);

  test("old project (rules off) keeps its tiles", () => {
    const p = defaultProject();
    p.layoutRules = offRules();
    const l = computeLayout(p);
    expect(l.floor!.tiles).toEqual(layoutTiles(floorRegion(p.shape), p.floorTiles, "floor"));
    expect(l.floor!.applied).toEqual([]);
    for (const w of Object.values(l.walls)) expect(w.applied).toEqual([]);
  });

  test("default project floor starts at the entry door wall", () => {
    const p = defaultProject();
    const l = computeLayout(p);
    const e = entryDoor(p)!;
    expect(l.floor!.applied).toContain("doorWall");
    const [x0, y0] = l.floor!.origin!;
    expect(anchored(p, e.axis === "x" ? x0 : y0, e)).toBeLessThan(1e-6);
    expect(l.report.floor).toBe(46564);
    expect(l.report.wallsNet).toBe(198929);
  });

  test("door on any wall, also an inner wall of the L, anchors the grid on that wall's line", () => {
    let inner = 0;
    for (const id of wallIds("L")) {
      const p = defaultProject();
      const door = p.walls.E.openings.splice(0, 1)[0];
      p.walls[id].openings.push({ ...door, offset: 5 });
      const e = entryDoor(p)!;
      const box = bboxOf(floorRegion(p.shape)[0][0]);
      const [lo, hi] = e.axis === "x" ? [box.minX, box.maxX] : [box.minY, box.maxY];
      if (Math.abs(e.line - lo) > 1e-6 && Math.abs(e.line - hi) > 1e-6) inner++;
      const [x0, y0] = floorOrigin(p);
      expect(anchored(p, e.axis === "x" ? x0 : y0, e)).toBeLessThan(1e-6);
    }
    expect(inner).toBeGreaterThan(0);
  });

  test("stale entryDoorId equals null; no doors gives no doorWall", () => {
    const a = defaultProject(), b = defaultProject();
    a.entryDoorId = "nope";
    expect(key(a)).toBe(key(b));
    expect(computeLayout(a).floor!.applied).toContain("doorWall");
    const q = defaultProject();
    q.walls.E.openings = [];
    expect(computeLayout(q).floor!.applied).not.toContain("doorWall");
  });

  test("non-straight pattern has no origin and no applied rules", () => {
    const p = defaultProject();
    p.floorTiles.pattern = "diamond";
    const l = computeLayout(p);
    expect(l.floor!.origin).toBeNull();
    expect(l.floor!.applied).toEqual([]);
  });

  test("appliedRules is the deduplicated union", () => {
    const l = computeLayout(defaultProject());
    const a = appliedRules(l, "floor");
    expect(new Set(a).size).toBe(a.length);
    expect(a).toEqual(expect.arrayContaining(l.floor!.applied));
  });
});
