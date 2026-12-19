import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { defaultProject, offRules } from "../../engine/defaults";
import { tileDims } from "../../engine/layout";
import { axisOrigin } from "../../engine/layout/start";
import { newOpening } from "../../engine/openings";
import { computeLayout } from "../../engine/results";
import type { Opening, Project } from "../../engine/types";
import { buildRoom, type RoomData } from "./build";

beforeAll(() => {
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
});

const zone = (over: Partial<Opening>): Opening => ({ ...newOpening("zone", "D"), ...over });

function project(tiled: boolean, openings: Opening[], tileHeight = 120): Project {
  const p = defaultProject();
  p.shape = { kind: "rect", dims: { A: 300, B: 260 }, rotation: 0, roomHeight: 260 };
  p.walls = Object.fromEntries(["A", "B", "C", "D"].map(id =>
    [id, { tiled: id === "A" ? tiled : true, tileHeight, customHeight: false, openings: id === "A" ? openings : [] }]));
  return p;
}

/** Meshes of wall A (back side): [paint, grout, tiles, ...], and their vertex counts. */
function wallA(p: Project) {
  const room = buildRoom(p, computeLayout(p), null, 0.65);
  const node = (room.userData.room as RoomData).nodes.find(n => n.id === "A")!;
  const meshes = node.tiled.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
  const verts = (m: THREE.Mesh) => m.geometry.getAttribute("position").count;
  const all = (g: THREE.Object3D) => { let n = 0; g.traverse(o => { if (o instanceof THREE.Mesh) n += verts(o); }); return n; };
  /** Distance of a mesh's vertices behind the wall plane (along the outward normal): [min, max]. */
  const behind = (m: THREE.Mesh): [number, number] => {
    const pos = m.geometry.getAttribute("position"), [ox, oy] = node.seg.out;
    const d = Array.from({ length: pos.count }, (_, i) => (pos.getX(i) - node.seg.a[0]) * ox + (pos.getZ(i) - node.seg.a[1]) * oy);
    return [Math.min(...d), Math.max(...d)];
  };
  return { meshes, verts, behind, total: all(node.tiled) };
}

describe("buildRoom zones", () => {
  it("untiled wall with a flat tiled zone: painted background kept whole, tiles and grout drawn", () => {
    const { meshes, verts } = wallA(project(false, [zone({ width: 100, height: 200 })]));
    expect(verts(meshes[0])).toBe(6); // paint: one full-wall rectangle, no hole
    expect(meshes.length).toBeGreaterThanOrEqual(3);
    expect(verts(meshes[2])).toBeGreaterThan(0); // tiles
  });

  it("a recess adds geometry compared with a flat zone", () => {
    const flat = wallA(project(false, [zone({ width: 100, height: 200 })]));
    const recess = wallA(project(false, [zone({ width: 100, height: 200, revealDepth: 10 })]));
    expect(recess.total).toBeGreaterThan(flat.total);
    expect(recess.verts(recess.meshes[0])).toBeGreaterThan(6); // wall paint has a hole for the recess
  });

  it("tiles inside a recess sit behind the wall plane, flat-zone tiles sit in front of it", () => {
    const recess = wallA(project(false, [zone({ width: 100, height: 200, revealDepth: 10 })]));
    const [lo, hi] = recess.behind(recess.meshes[2]);
    expect(lo).toBeCloseTo(9.9, 5);
    expect(hi).toBeCloseTo(9.9, 5);
    const flat = wallA(project(false, [zone({ width: 100, height: 200 })]));
    expect(flat.behind(flat.meshes[2])[1]).toBeLessThan(0);
  });

  it("untiled zone is a hole like a window and draws no zone tiles", () => {
    const { meshes, verts } = wallA(project(true, [zone({ tiled: false, width: 100, height: 100, sill: 20 })]));
    expect(verts(meshes[0])).toBeGreaterThan(6);
  });

  it("does not throw for sill 0, top at room height, or a zone sticking out of the wall", () => {
    for (const o of [
      zone({ height: 260, revealDepth: 8 }),
      zone({ height: 400, revealDepth: 8, sill: 0 }),
      zone({ width: 500, offset: 200, height: 100, revealDepth: 5 }),
      zone({ tiled: false, height: 260 }),
    ]) {
      for (const tiled of [true, false]) expect(() => wallA(project(tiled, [o]))).not.toThrow();
    }
  });

  it("a recess with sill 0 has no sill face, one with sill > 0 has (reveal mesh only)", () => {
    // reveal mesh = meshes[3] (paint, grout, tiles, reveal) on a tiled wall; untiled zone, bare strips only (tiledReveal false): back + 2 jambs + top [+ sill]
    const floor = wallA(project(true, [zone({ tiled: false, height: 100, revealDepth: 8, tiledReveal: false })]));
    const raised = wallA(project(true, [zone({ tiled: false, height: 100, sill: 50, revealDepth: 8, tiledReveal: false })]));
    expect(floor.verts(floor.meshes[3])).toBe(6 * 4);
    expect(raised.verts(raised.meshes[3])).toBe(6 * 5);
  });

  it("mixed wall: tiles outside a recess stay on the wall plane, tiles inside sit at the recess depth", () => {
    const p = project(true, [zone({ offset: 50, width: 100, height: 200, revealDepth: 10 })]); // crosses tileHeight 120
    const { meshes } = wallA(p);
    const pos = meshes[2].geometry.getAttribute("position");
    const node = (buildRoom(p, computeLayout(p), null, 0.65).userData.room as RoomData).nodes.find(n => n.id === "A")!;
    const [ox, oy] = node.seg.out;
    const depths = Array.from({ length: pos.count }, (_, i) => (pos.getX(i) - node.seg.a[0]) * ox + (pos.getZ(i) - node.seg.a[1]) * oy);
    const inside = depths.filter(d => d > 1), outside = depths.filter(d => d <= 1);
    expect(inside.length).toBeGreaterThan(0);
    expect(outside.length).toBeGreaterThan(0);
    for (const d of inside) expect(d).toBeCloseTo(9.9, 5);
    for (const d of outside) expect(d).toBeCloseTo(-0.1, 5);
  });
});

describe("reveal grid origin", () => {
  const win = { ...newOpening("window", "D"), width: 80, height: 60, sill: 80, revealDepth: 15, tiledReveal: true, offset: 70 };
  const tiles = (p: Project) => { p.wallTiles = { ...p.wallTiles, a: 40, b: 25, start: "center" }; return p; };

  it("rules off: the wall layout origin equals the old reveal origin and the scene builds", () => {
    const p = tiles(project(true, [win]));
    p.layoutRules = offRules();
    const l = computeLayout(p);
    expect(l.walls.A.origin![0]).toBeCloseTo(axisOrigin(0, 300, 40, p.wallTiles.grout / 10, "center"), 9);
    expect(wallA(p).total).toBeGreaterThan(0);
  });

  it("reveal tile joints sit on the wall grid lines of the layout origin", () => {
    const p = tiles(project(true, [win]));
    p.layoutRules = offRules();
    const { w, g } = tileDims(p.wallTiles), pitch = w + g;
    const origin = computeLayout(p).walls.A.origin![0];
    const mod = (v: number) => ((v % pitch) + pitch) % pitch;
    const near = (a: number, b: number) => Math.min(Math.abs(a - b), pitch - Math.abs(a - b)) < 1e-3;
    // precondition: the grid is shifted away from the old fallback origin 0, so the test cannot pass vacuously
    for (const base of [0, w]) for (const own of [origin, origin + w]) expect(near(mod(own), mod(base))).toBe(false);

    const room = buildRoom(p, computeLayout(p), null, 0.65);
    const node = (room.userData.room as RoomData).nodes.find(n => n.id === "A")!;
    const mesh = node.tiled.children.find((c): c is THREE.Mesh =>
      c instanceof THREE.Mesh && (c.material as THREE.MeshBasicMaterial).vertexColors === true)!;
    const pos = mesh.geometry.getAttribute("position");
    const [ax, az] = node.seg.a, dx = node.seg.b[0] - ax, dz = node.seg.b[1] - az, len = Math.hypot(dx, dz);
    const us = Array.from({ length: pos.count }, (_, i) => ((pos.getX(i) - ax) * dx + (pos.getZ(i) - az) * dz) / len);
    const lo = Math.min(...us), hi = Math.max(...us);
    const inner = us.filter(u => u > lo + 0.5 && u < hi - 0.5);
    expect(inner.length).toBeGreaterThan(0);
    for (const u of inner) expect(near(mod(u), mod(origin)) || near(mod(u), mod(origin + w))).toBe(true);
  });
});

describe("reveal grid origin, start from the top", () => {
  const win = { ...newOpening("window", "D"), width: 80, height: 60, sill: 80, revealDepth: 15, tiledReveal: true, offset: 70 };

  it("jamb tile joints sit on the wall's vertical grid lines when the wall starts from the top", () => {
    const p = project(true, [win]);
    p.wallTiles = { ...p.wallTiles, a: 40, b: 25, startV: "top" };
    p.layoutRules = offRules();
    const { h, g } = tileDims(p.wallTiles), pitch = h + g;
    const oy = computeLayout(p).walls.A.origin![1];
    const mod = (v: number) => ((v % pitch) + pitch) % pitch;
    const near = (a: number, b: number) => Math.min(Math.abs(a - b), pitch - Math.abs(a - b)) < 1e-3;
    // precondition: the vertical grid is shifted away from the floor, so the test cannot pass vacuously
    expect(near(mod(oy), 0)).toBe(false);

    const room = buildRoom(p, computeLayout(p), null, 0.65);
    const node = (room.userData.room as RoomData).nodes.find(n => n.id === "A")!;
    const mesh = node.tiled.children.find((c): c is THREE.Mesh =>
      c instanceof THREE.Mesh && (c.material as THREE.MeshBasicMaterial).vertexColors === true)!;
    const pos = mesh.geometry.getAttribute("position");
    const ys = Array.from({ length: pos.count }, (_, i) => pos.getY(i)).filter(y => y > 80.5 && y < 119.5);
    expect(ys.length).toBeGreaterThan(0);
    for (const y of ys) expect(near(mod(y), mod(oy)) || near(mod(y), mod(oy + h))).toBe(true);
  });
});
