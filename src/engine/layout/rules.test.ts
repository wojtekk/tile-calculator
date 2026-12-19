import { describe, expect, it } from "vitest";
import type { Box } from "../geom";
import type { MultiPoly, RuleState, TileSettings } from "../types";
import { defaultTiles } from "../defaults";
import { layoutPlan, tileDims } from "./index";
import { NO_RULES, planOrigins, type EntryDoor, type FloorGrid, type PlanCtx, type WallLink } from "./rules";
import { axisOrigin, narrowestPiece } from "./start";

const EPS = 1e-6;
const tile = (over: Partial<TileSettings> = {}): TileSettings =>
  ({ ...defaultTiles("floor"), a: 59.8, b: 59.8, grout: 3, pattern: "straight", rotation: 0, ...over });
const box = (minX: number, minY: number, w: number, h: number): Box =>
  ({ minX, minY, maxX: minX + w, maxY: minY + h, w, h });
const rules = (...ids: RuleState["id"][]): RuleState[] => ids.map(id => ({ id, on: true }));
const ctx = (r: RuleState[], entry: EntryDoor | null = null): PlanCtx => ({ ...NO_RULES, rules: r, entry });
/** Distance of v to the nearest multiple of pitch. */
const offGrid = (v: number, pitch: number) => {
  const d = ((v % pitch) + pitch) % pitch;
  return Math.min(d, pitch - d);
};

describe("planOrigins baseline", () => {
  const b = box(0, 0, 250, 310);
  it("no rules gives the baseline", () => {
    const t = tile(), { w, h, g } = tileDims(t);
    for (const start of ["center", "corner"] as const) {
      const tt = tile({ start });
      for (const c of [NO_RULES, ctx([{ id: "doorWall", on: false }, { id: "noNarrow", on: false }])]) {
        const f = planOrigins(b, tt, "floor", c);
        expect(f).toEqual({ x0: axisOrigin(0, 250, w, g, start), y0: axisOrigin(0, 310, h, g, start), applied: [] });
        const wl = planOrigins(b, tt, "wall", c);
        expect(wl).toEqual({ x0: axisOrigin(0, 250, w, g, start), y0: 0, applied: [] });
      }
    }
  });
});

describe("doorWall", () => {
  const b = box(10, 20, 250, 310);
  const cases: { axis: "x" | "y"; interiorPositive: boolean; rotation: 0 | 90 }[] = [];
  for (const axis of ["x", "y"] as const) for (const ip of [true, false]) for (const rotation of [0, 90] as const)
    cases.push({ axis, interiorPositive: ip, rotation });
  it.each(cases)("anchors a full tile on the wall line %o", ({ axis, interiorPositive, rotation }) => {
    const t = tile({ a: 59.8, b: 30, rotation });
    const { w, h, g } = tileDims(t);
    const size = axis === "x" ? w : h;
    const line = axis === "x" ? 77.3 : 123.4;
    const e: EntryDoor = { axis, line, interiorPositive, centre: 100 };
    const base = planOrigins(b, t, "floor", NO_RULES);
    const p = planOrigins(b, t, "floor", ctx(rules("doorWall"), e));
    const v = axis === "x" ? p.x0 : p.y0;
    expect(offGrid(interiorPositive ? v - line : v + size - line, size + g)).toBeLessThan(EPS);
    expect(interiorPositive ? v : v + size).toBeCloseTo(line, 9);
    expect(p.applied).toEqual(["doorWall"]);
    if (axis === "x") expect(p.y0).toBe(base.y0); else expect(p.x0).toBe(base.x0);
  });
  it("without entry changes nothing", () => {
    expect(planOrigins(b, tile(), "floor", ctx(rules("doorWall")))).toEqual(planOrigins(b, tile(), "floor", NO_RULES));
  });
  it("on a wall surface changes nothing", () => {
    const e: EntryDoor = { axis: "x", line: 77.3, interiorPositive: true, centre: 100 };
    expect(planOrigins(b, tile(), "wall", ctx(rules("doorWall"), e))).toEqual(planOrigins(b, tile(), "wall", NO_RULES));
  });
});

describe("noNarrow", () => {
  const t = tile({ start: "corner" });
  const { w, h, g } = tileDims(t);
  const lens: number[] = [];
  for (let l = 100; l <= 400; l += 7) lens.push(l);
  it("never worsens the narrowest piece and applies only when needed", () => {
    for (const len of lens) for (const axis of ["x", "y"] as const) {
      const b = axis === "x" ? box(5, 3, len, 200) : box(5, 3, 200, len);
      const size = axis === "x" ? w : h;
      const min = axis === "x" ? 5 : 3;
      const base = planOrigins(b, t, "floor", NO_RULES);
      const p = planOrigins(b, t, "floor", ctx(rules("noNarrow")));
      const before = narrowestPiece(min, len, size, g, axis === "x" ? base.x0 : base.y0);
      const after = narrowestPiece(min, len, size, g, axis === "x" ? p.x0 : p.y0);
      expect(after).toBeGreaterThanOrEqual(before - EPS);
      const o = axis === "x" ? p.x0 : p.y0, o0 = axis === "x" ? base.x0 : base.y0;
      if (before < size / 3 - 1e-9) {
        expect(p.applied).toContain("noNarrow");
        expect(o).not.toBe(o0);
      } else {
        expect(o).toBe(o0);
      }
    }
  });
  it("reports noNarrow and moves x whenever the baseline has a narrow piece", () => {
    let hit = 0;
    for (const len of lens) {
      const b = box(0, 0, len, 60);
      const base = planOrigins(b, t, "floor", NO_RULES);
      const p = planOrigins(b, t, "floor", ctx(rules("noNarrow")));
      const bad = narrowestPiece(0, len, w, g, base.x0) < w / 3 - 1e-9;
      if (bad) {
        hit++;
        expect(p.applied).toContain("noNarrow");
        expect(p.x0).not.toBe(base.x0);
      }
    }
    expect(hit).toBeGreaterThan(0);
  });
  it("leaves a fine baseline alone", () => {
    const b = box(0, 0, 5 * (w + g) - g, 5 * (h + g) - g); // whole tiles
    const p = planOrigins(b, t, "floor", ctx(rules("noNarrow")));
    expect(p.applied).toEqual([]);
    expect(p).toEqual({ ...planOrigins(b, t, "floor", NO_RULES), applied: [] });
  });
  it("on a wall only x may change", () => {
    for (const len of lens) {
      const b = box(4, 9, len, 233);
      const p = planOrigins(b, t, "wall", ctx(rules("noNarrow")));
      expect(p.y0).toBe(9);
      expect(narrowestPiece(4, len, w, g, p.x0)).toBeGreaterThanOrEqual(
        narrowestPiece(4, len, w, g, planOrigins(b, t, "wall", NO_RULES).x0) - EPS);
    }
  });
});

describe("rule order", () => {
  const t = tile({ start: "corner" });
  const { w, g } = tileDims(t);
  // Find a length where noNarrow would move x.
  const len = [...Array(300).keys()].map(i => 100 + i).find(l => narrowestPiece(0, l, w, g, 0) < w / 3 - 1e-9)!;
  const b = box(0, 0, len, 250);
  const e: EntryDoor = { axis: "x", line: 13.7, interiorPositive: true, centre: 50 };
  it("the rule listed first wins the shared axis", () => {
    const dFirst = planOrigins(b, t, "floor", ctx(rules("doorWall", "noNarrow"), e));
    expect(dFirst.x0).toBeCloseTo(13.7, 9);
    expect(dFirst.applied[0]).toBe("doorWall");
    const nFirst = planOrigins(b, t, "floor", ctx(rules("noNarrow", "doorWall"), e));
    const base = planOrigins(b, t, "floor", NO_RULES);
    expect(nFirst.x0).not.toBe(base.x0);
    expect(nFirst.x0).not.toBeCloseTo(13.7, 9);
    expect(nFirst.applied[0]).toBe("noNarrow");
    expect(nFirst.applied).not.toContain("doorWall");
  });
});

describe("viewAxis", () => {
  const b = box(10, 20, 250, 310);
  const t = tile({ a: 59.8, b: 30 });
  const { w, h } = tileDims(t);
  it("centres a tile on the door centre along the other axis", () => {
    const base = planOrigins(b, t, "floor", NO_RULES);
    const ex: EntryDoor = { axis: "x", line: 77.3, interiorPositive: true, centre: 141.7 };
    const px = planOrigins(b, t, "floor", ctx(rules("viewAxis"), ex));
    expect(px.y0 + h / 2).toBeCloseTo(141.7, 9);
    expect(px.x0).toBe(base.x0);
    expect(px.applied).toEqual(["viewAxis"]);
    const ey: EntryDoor = { axis: "y", line: 123.4, interiorPositive: false, centre: 99.2 };
    const py = planOrigins(b, t, "floor", ctx(rules("viewAxis"), ey));
    expect(py.x0 + w / 2).toBeCloseTo(99.2, 9);
    expect(py.y0).toBe(base.y0);
    expect(py.applied).toEqual(["viewAxis"]);
  });
  it("with doorWall decides both axes", () => {
    const e: EntryDoor = { axis: "x", line: 77.3, interiorPositive: true, centre: 141.7 };
    const p = planOrigins(b, t, "floor", ctx(rules("doorWall", "viewAxis"), e));
    expect(p.x0).toBeCloseTo(77.3, 9);
    expect(p.y0 + h / 2).toBeCloseTo(141.7, 9);
    expect(p.applied).toEqual(["doorWall", "viewAxis"]);
  });
  it("is reported even when the value equals the baseline", () => {
    const base = planOrigins(b, t, "floor", NO_RULES);
    const e: EntryDoor = { axis: "x", line: 0, interiorPositive: true, centre: base.y0 + h / 2 };
    const p = planOrigins(b, t, "floor", ctx(rules("viewAxis"), e));
    expect(p.y0).toBeCloseTo(base.y0, 9);
    expect(p.applied).toEqual(["viewAxis"]);
  });
  it("claims its axis: a later noNarrow leaves it alone even when narrow", () => {
    const tt = tile({ start: "corner" });
    const { w: tw, h: th, g } = tileDims(tt);
    // x is whole tiles (noNarrow has nothing to do there); the centre leaves a sliver on y.
    const bb = box(0, 0, 4 * (tw + g) - g, 310);
    const centre = [...Array(400).keys()].map(i => 50 + i * 0.5)
      .find(c => narrowestPiece(0, 310, th, g, c - th / 2) < th / 3 - 1e-9)!;
    const e: EntryDoor = { axis: "x", line: 0, interiorPositive: true, centre };
    const p = planOrigins(bb, tt, "floor", ctx(rules("viewAxis", "noNarrow"), e));
    expect(p.y0 + th / 2).toBeCloseTo(centre, 9);
    expect(p.applied).toEqual(["viewAxis"]);
  });
  it("without entry, or on a wall, changes nothing", () => {
    expect(planOrigins(b, t, "floor", ctx(rules("viewAxis")))).toEqual(planOrigins(b, t, "floor", NO_RULES));
    const e: EntryDoor = { axis: "x", line: 77.3, interiorPositive: true, centre: 141.7 };
    expect(planOrigins(b, t, "wall", ctx(rules("viewAxis"), e))).toEqual(planOrigins(b, t, "wall", NO_RULES));
  });
});

describe("wallsMatchFloor", () => {
  const wallBox = box(0, 0, 320, 232);
  const floorOrigin: [number, number] = [13.7, 41.2];
  const link = (axis: "x" | "y", dir: 1 | -1, start: number): WallLink => ({ axis, start, dir });
  const wctx = (f: FloorGrid | null, l: WallLink | null, r = rules("wallsMatchFloor")): PlanCtx =>
    ({ rules: r, entry: null, floor: f, wall: l });
  /** Floor-frame lower edge of the wall tile that starts at u. */
  const floorLo = (l: WallLink, u: number, w: number) => (l.dir > 0 ? l.start + u : l.start - u - w);
  const cases: { axis: "x" | "y"; dir: 1 | -1; start: number }[] = [];
  for (const axis of ["x", "y"] as const) for (const dir of [1, -1] as const) for (const start of [0, 137.3, 260])
    cases.push({ axis, dir, start });

  it.each(cases)("equal pitch: every wall tile edge lands on a floor tile edge %o", ({ axis, dir, start }) => {
    const t = tile({ start: "corner" });
    const { w, h, g } = tileDims(t);
    const f: FloorGrid = { origin: floorOrigin, w, h, g };
    const l = link(axis, dir, start);
    const p = planOrigins(wallBox, t, "wall", wctx(f, l));
    const pitch = (axis === "x" ? w : h) + g;
    for (let j = -2; j < 8; j++) {
      const lo = floorLo(l, p.x0 + j * (w + g), w);
      expect(offGrid(lo - floorOrigin[axis === "x" ? 0 : 1], pitch)).toBeLessThan(EPS);
    }
    expect(p.y0).toBe(0);
    const base = planOrigins(wallBox, t, "wall", NO_RULES);
    const moved = Math.abs(p.x0 - base.x0) > 1e-9;
    expect(p.applied).toEqual(moved ? ["wallsMatchFloor"] : []);
  });

  it.each(cases)("different pitch: the first joint lands on the nearest floor edge %o", ({ axis, dir, start }) => {
    const t = tile({ a: 30, b: 30, start: "corner" });
    const ft = tile({ a: 59.8, b: 59.8 });
    const { w, g } = tileDims(t);
    const fd = tileDims(ft);
    const f: FloorGrid = { origin: floorOrigin, w: fd.w, h: fd.h, g: fd.g };
    const l = link(axis, dir, start);
    const base = planOrigins(wallBox, t, "wall", NO_RULES);
    const p = planOrigins(wallBox, t, "wall", wctx(f, l));
    const pf = fd.w + fd.g;
    expect(offGrid(floorLo(l, p.x0, w) - floorOrigin[axis === "x" ? 0 : 1], pf)).toBeLessThan(EPS);
    expect(Math.abs(p.x0 - base.x0)).toBeLessThanOrEqual(pf / 2 + EPS);
    expect(g).toBeGreaterThan(0);
  });

  it("flipping the direction changes the result (mutation guard)", () => {
    const t = tile({ start: "corner" });
    const { w, h, g } = tileDims(t);
    const f: FloorGrid = { origin: floorOrigin, w, h, g };
    const a = planOrigins(wallBox, t, "wall", wctx(f, link("x", 1, 100)));
    const b = planOrigins(wallBox, t, "wall", wctx(f, link("x", -1, 100)));
    expect(Math.abs(a.x0 - b.x0)).toBeGreaterThan(1e-6);
  });

  it("leaves the baseline untouched without floor, without link, on the floor surface, when off or when claimed", () => {
    const t = tile({ start: "corner" });
    const { w, h, g } = tileDims(t);
    const f: FloorGrid = { origin: floorOrigin, w, h, g };
    const l = link("x", 1, 100);
    const base = planOrigins(wallBox, t, "wall", NO_RULES);
    expect(planOrigins(wallBox, t, "wall", wctx(null, l))).toEqual(base);
    expect(planOrigins(wallBox, t, "wall", wctx(f, null))).toEqual(base);
    expect(planOrigins(wallBox, t, "wall", wctx(f, l, [{ id: "wallsMatchFloor", on: false }]))).toEqual(base);
    const fl = planOrigins(box(0, 0, 250, 310), t, "floor", wctx(f, l));
    expect(fl).toEqual(planOrigins(box(0, 0, 250, 310), t, "floor", NO_RULES));
  });

  it("does not report when the baseline already matches", () => {
    const t = tile({ start: "corner" });
    const { w, h, g } = tileDims(t);
    const l = link("x", 1, 0);
    const f: FloorGrid = { origin: [planOrigins(wallBox, t, "wall", NO_RULES).x0, 0], w, h, g };
    expect(planOrigins(wallBox, t, "wall", wctx(f, l)).applied).toEqual([]);
  });

  it("noNarrow that claimed x wins over wallsMatchFloor placed after it", () => {
    const t = tile({ start: "corner" });
    const { w, h, g } = tileDims(t);
    const f: FloorGrid = { origin: floorOrigin, w, h, g };
    const l = link("x", 1, 100);
    for (let len = 100; len <= 400; len += 7) {
      const b = box(0, 0, len, 232);
      const nn = planOrigins(b, t, "wall", wctx(f, l, rules("noNarrow")));
      const both = planOrigins(b, t, "wall", wctx(f, l, rules("noNarrow", "wallsMatchFloor")));
      if (nn.applied.includes("noNarrow")) expect(both).toEqual(nn);
    }
  });
});

describe("startV top", () => {
  const b = box(0, 0, 250, 310);
  it("wall: grid starts so the top edge sits on maxY, x and rules untouched", () => {
    const t = tile({ startV: "top" }), { h } = tileDims(t);
    const base = planOrigins(b, tile(), "wall", NO_RULES);
    const p = planOrigins(b, t, "wall", NO_RULES);
    expect(p.y0).toBeCloseTo(310 - h, 9);
    expect(p.x0).toBe(base.x0);
    expect(p.applied).toEqual([]);
  });
  it("wall: floor value and missing field both start at minY", () => {
    expect(planOrigins(b, tile({ startV: "floor" }), "wall", NO_RULES).y0).toBe(0);
    expect(planOrigins(b, tile(), "wall", NO_RULES).y0).toBe(0);
  });
  it("wall with its own height: top is that wall's maxY", () => {
    const t = tile({ startV: "top" }), { h } = tileDims(t);
    expect(planOrigins(box(0, 40, 250, 150), t, "wall", NO_RULES).y0).toBeCloseTo(190 - h, 9);
  });
  it("wall lower than one tile: negative y0, no throw", () => {
    const t = tile({ startV: "top" }), { h } = tileDims(t);
    expect(planOrigins(box(0, 0, 250, 20), t, "wall", NO_RULES).y0).toBeCloseTo(20 - h, 9);
  });
  it("floor ignores startV", () => {
    expect(planOrigins(b, tile({ startV: "top" }), "floor", NO_RULES)).toEqual(planOrigins(b, tile(), "floor", NO_RULES));
  });
  it("layoutPlan: top row whole at maxY, bottom row cut", () => {
    const region = [[[[0, 0], [250, 0], [250, 310], [0, 310], [0, 0]]]] as MultiPoly;
    const ys = (tt: TileSettings) => layoutPlan(region, tt, "wall").tiles.flatMap(p => p[0].map(pt => pt[1]));
    const top = ys(tile({ startV: "top" })), floor = ys(tile());
    expect(Math.max(...top)).toBeCloseTo(310, 9);
    expect(Math.min(...top)).toBeLessThan(0);
    expect(Math.min(...floor)).toBeCloseTo(0, 9);
    expect(Math.max(...floor)).toBeGreaterThan(310);
  });
});
