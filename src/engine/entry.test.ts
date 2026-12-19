import { describe, expect, it } from "vitest";
import { DEFAULT_DIMS, defaultProject, defaultWalls } from "./defaults";
import { entryDoor, pickEntryDoor, wallLink } from "./entry";
import { area, intersect, rect } from "./geom";
import { newOpening } from "./openings";
import { floorRegion } from "./regions";
import { bboxOf, neighbours, outline, wallIds, wallSegments } from "./shape";
import type { Project, Rotation, ShapeKind } from "./types";

const inside = (p: Project, x: number, y: number) => area(intersect(floorRegion(p.shape), rect(x - 0.05, y - 0.05, 0.1, 0.1))) > 0.001;

function project(kind: ShapeKind, rotation: Rotation): Project {
  const p = defaultProject();
  return { ...p, shape: { ...p.shape, kind, dims: { ...DEFAULT_DIMS[kind] }, rotation }, walls: defaultWalls(kind, 232), entryDoorId: null };
}

describe("entryDoor", () => {
  it.each(["rect", "L", "T"] as const)("interior lies on the interiorPositive side (%s)", kind => {
    for (const rotation of [0, 90, 180, 270] as const) for (const id of wallIds(kind)) {
      const p = project(kind, rotation);
      const left = neighbours(p.shape, id)[0];
      const len = wallSegments(p.shape).find(x => x.id === id)!.length;
      p.walls[id].openings.push({ ...newOpening("door", left), width: Math.min(80, len / 2) });
      const e = entryDoor(p)!;
      expect(e).not.toBeNull();
      const pt = (d: number): [number, number] => e.axis === "x" ? [e.line + d, e.centre] : [e.centre, e.line + d];
      const s = e.interiorPositive ? 1 : -1;
      expect(inside(p, ...pt(s))).toBe(true);
      expect(inside(p, ...pt(-s))).toBe(false);
    }
  });
  // Door 50 wide, 30 cm from the nearest wall edge: centre is 55 cm from that edge, so mirroring is detectable.
  // Expected values are worked out by hand from the outline (y flipped to floor coordinates, y up).
  type Case = [ShapeKind, Rotation, string, "x" | "y", number, boolean, number, number];
  const cases: Case[] = [
    // kind, rotation, wall, axis, line, interiorPositive, centre from left wall, centre from right wall
    ["rect", 0, "A", "y", 260, false, 55, 265],
    ["rect", 0, "B", "x", 320, false, 205, 55],
    ["rect", 90, "A", "x", 260, false, 265, 55],
    ["rect", 90, "B", "y", 0, true, 205, 55],
    ["L", 0, "B", "x", 178, false, 228, 182],
    ["L", 0, "D", "x", 148, false, 72, 55],
  ];
  it.each(cases)("centre and line, door from the left or right wall (%s %i wall %s)", (kind, rotation, wall, axis, line, ip, fromLeft, fromRight) => {
    const [left, right] = neighbours(project(kind, rotation).shape, wall);
    for (const [from, centre] of [[left, fromLeft], [right, fromRight]] as const) {
      const p = project(kind, rotation);
      p.walls[wall].openings.push({ ...newOpening("door", from), width: 50, offset: 30 });
      const e = entryDoor(p)!;
      expect(e.axis).toBe(axis);
      expect(e.interiorPositive).toBe(ip);
      expect(e.line).toBeCloseTo(line, 9);
      expect(e.centre).toBeCloseTo(centre, 9);
    }
  });
  it("works for the default L project", () => {
    const e = entryDoor(defaultProject())!;
    expect(e).not.toBeNull();
  });
  it("is null without doors", () => {
    expect(entryDoor(project("rect", 0))).toBeNull();
  });
});

describe("pickEntryDoor", () => {
  const two = () => {
    const p = project("rect", 0);
    p.walls.B.openings.push({ ...newOpening("door", "A"), id: "b-door" });
    p.walls.C.openings.push({ ...newOpening("door", "B"), id: "c-door" });
    return p;
  };
  it("honours entryDoorId", () => {
    const p = two();
    expect(pickEntryDoor({ ...p, entryDoorId: "c-door" })?.opening.id).toBe("c-door");
  });
  it("falls back to the first door for null and for a stale id", () => {
    const p = two();
    expect(pickEntryDoor(p)?.opening.id).toBe("b-door");
    expect(pickEntryDoor({ ...p, entryDoorId: "gone" })?.opening.id).toBe("b-door");
  });
  it("returns null without doors", () => {
    expect(pickEntryDoor(project("T", 0))).toBeNull();
  });
});

describe("wallLink", () => {
  it.each(["rect", "L", "T"] as const)("u = 0 and u = length hit the wall corners in floor coordinates (%s)", kind => {
    for (const rotation of [0, 90, 180, 270] as const) {
      const p = project(kind, rotation);
      const H = bboxOf(outline(p.shape)).h;
      for (const s of wallSegments(p.shape)) {
        const l = wallLink(p, s.id)!;
        expect(l).not.toBeNull();
        const horizontal = Math.abs(s.b[0] - s.a[0]) > Math.abs(s.b[1] - s.a[1]);
        expect(l.axis).toBe(horizontal ? "x" : "y");
        const [ca, cb] = horizontal ? [s.a[0], s.b[0]] : [H - s.a[1], H - s.b[1]];
        expect(l.start + l.dir * 0).toBeCloseTo(ca, 9);
        expect(l.start + l.dir * s.length).toBeCloseTo(cb, 0);
      }
    }
  });
  it("is null for an unknown wall", () => {
    expect(wallLink(project("rect", 0), "Z")).toBeNull();
  });
  it("rect at rotation 0: A runs along x from the left, B up the right side", () => {
    const p = project("rect", 0);
    expect(wallLink(p, "A")).toEqual({ axis: "x", start: 0, dir: 1 });
    expect(wallLink(p, "B")).toEqual({ axis: "y", start: 260, dir: -1 });
  });
});
