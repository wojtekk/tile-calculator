import { describe, expect, test } from "vitest";
import { areaMethod } from "./areaMethod";
import { defaultProject, offRules } from "./defaults";
import { entryDoor, wallLink } from "./entry";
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
    expect(r.walls.layoutSum).toBe(r.walls.whole + r.walls.cutTiles + 3);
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
    expect(r.floor.layoutSum).toBe(r.floor.whole + r.floor.cutTiles);
    expect(r.floor.fromOffcuts).toBe(r.floor.cut - r.floor.cutTiles);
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

describe("docinki z resztek", () => {
  const room = (cutMargin = 1) => {
    const q = defaultProject();
    q.shape = { ...q.shape, kind: "rect", dims: { A: 250, B: 250 } };
    q.walls = Object.fromEntries(wallIds("rect").map(id => [id, { tiled: true, tileHeight: 232, customHeight: false, openings: [] }]));
    q.entryDoorId = null;
    q.layoutRules = offRules();
    q.floorTiles = { ...q.floorTiles, a: 60, b: 60, grout: 0, start: "corner", pattern: "straight", cutMargin };
    return q;
  };
  const floor = (q: Project) => {
    const f = computeResults(q, computeLayout(q)).floor;
    if (!f.ok) throw new Error("floor not ok");
    return f;
  };

  test("prosto: docinki z resztek", () => {
    const f = floor(room());
    expect(f.cut).toBeGreaterThan(0);
    expect(f.cutTiles).toBeLessThan(f.cut);
    expect(f.fromOffcuts).toBe(f.cut - f.cutTiles);
    expect(f.layoutSum).toBe(f.whole + f.cutTiles);
  });
  test("margines 100: bez resztek", () => {
    const f = floor(room(100));
    expect(f.cutTiles).toBe(f.cut);
    expect(f.fromOffcuts).toBe(0);
  });
  test("jodełka: cutTiles === cut", () => {
    const q = defaultProject();
    q.floorTiles = { ...q.floorTiles, a: 60, b: 20, pattern: "herringbone" };
    const f = floor(q);
    expect(f.cut).toBeGreaterThan(0);
    expect(f.cutTiles).toBe(f.cut);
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

describe("wallsMatchFloor in computeLayout", () => {
  const withRule = (floorStart: "center" | "corner" = "center"): Project => {
    const q = defaultProject();
    q.layoutRules = { ...offRules(), wall: [{ id: "noNarrow", on: false }, { id: "wallsMatchFloor", on: true }] };
    q.floorTiles = { ...q.floorTiles, start: floorStart };
    q.wallTiles = { ...q.wallTiles, a: q.floorTiles.a, b: q.floorTiles.b, grout: q.floorTiles.grout };
    return q;
  };
  const offGrid = (v: number, pitch: number) => { const d = ((v % pitch) + pitch) % pitch; return Math.min(d, pitch - d); };
  /** Vertical tile edges (lower edge in the floor frame) of a wall, via the wall link. */
  const edges = (q: Project, id: string) => {
    const l = computeLayout(q);
    const k = wallLink(q, id)!;
    const w = tileDims(q.wallTiles).w;
    const lo = l.walls[id].tiles.map(t => Math.min(...t.flatMap(r => r.map(([x]) => x))))
      .map(u => (k.dir > 0 ? k.start + u : k.start - u - w));
    return { l, k, lo };
  };

  test.each(["center", "corner"] as const)("wall A joints coincide with floor joints (floor start %s)", start => {
    const q = withRule(start);
    const { l, k, lo } = edges(q, "A");
    const f = tileDims(q.floorTiles);
    expect(lo.length).toBeGreaterThan(0);
    for (const v of lo) expect(offGrid(v - l.floor!.origin![k.axis === "x" ? 0 : 1], f.w + f.g)).toBeLessThan(1e-6);
  });

  test("the rect room walls whose floor axis size equals the wall tile width, at rotations 0 and 90", () => {
    for (const rotation of [0, 90] as const) {
      const q = withRule();
      q.shape = { ...q.shape, kind: "rect", dims: { A: 320, B: 260 }, rotation };
      q.walls = Object.fromEntries(wallIds("rect").map(id => [id, { tiled: true, tileHeight: 232, customHeight: false, openings: [] }]));
      q.floorTiles = { ...q.floorTiles, start: "corner", a: 50, b: 30 };
      q.wallTiles = { ...q.wallTiles, a: 50, b: 30, grout: q.floorTiles.grout };
      for (const id of wallIds("rect")) {
        const { l, k, lo } = edges(q, id);
        const f = tileDims(q.floorTiles);
        const pitch = (k.axis === "x" ? f.w : f.h) + f.g;
        const w = tileDims(q.wallTiles).w;
        // equal sizes along the wall axis only when the floor size on that axis equals the wall tile width
        if (Math.abs((k.axis === "x" ? f.w : f.h) - w) > 1e-9) continue;
        for (const v of lo) expect(offGrid(v - l.floor!.origin![k.axis === "x" ? 0 : 1], pitch)).toBeLessThan(1e-6);
      }
    }
  });

  test("the L room: every wall, including the inner ones, matches", () => {
    const q = withRule("corner");
    for (const id of wallIds("L")) {
      const { l, k, lo } = edges(q, id);
      if (k.axis === "y") continue; // floor tiles are square, so both axes match; checked below
      const f = tileDims(q.floorTiles);
      for (const v of lo) expect(offGrid(v - l.floor!.origin![0], f.w + f.g)).toBeLessThan(1e-6);
    }
    for (const id of wallIds("L")) {
      const { l, k, lo } = edges(q, id);
      if (k.axis === "x") continue;
      const f = tileDims(q.floorTiles);
      for (const v of lo) expect(offGrid(v - l.floor!.origin![1], f.h + f.g)).toBeLessThan(1e-6);
    }
  });

  test("the floor is built before the walls: walls follow the floor origin", () => {
    const a = computeLayout(withRule("center")), b = computeLayout(withRule("corner"));
    expect(a.floor!.origin).not.toEqual(b.floor!.origin);
    // walls differ between the two projects only through the floor origin
    const same = Object.keys(a.walls).every(id => a.walls[id].origin![0] === b.walls[id].origin![0]);
    expect(same).toBe(false);
  });

  test("diamond floor: the rule changes nothing and reports nothing", () => {
    const q = withRule();
    q.floorTiles = { ...q.floorTiles, pattern: "diamond" };
    const off = withRule();
    off.floorTiles = q.floorTiles;
    off.layoutRules = offRules();
    const l = computeLayout(q), lo = computeLayout(off);
    for (const id of Object.keys(l.walls)) {
      expect(l.walls[id].origin).toEqual(lo.walls[id].origin);
      expect(l.walls[id].applied).toEqual([]);
    }
  });

  test("off by default and the default tile counts are unchanged", () => {
    const d = defaultProject();
    expect(d.layoutRules.wall.find(r => r.id === "wallsMatchFloor")!.on).toBe(false);
    const l = computeLayout(d);
    for (const w of Object.values(l.walls)) expect(w.applied).not.toContain("wallsMatchFloor");
  });
});
