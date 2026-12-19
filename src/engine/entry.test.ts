import { describe, expect, it } from "vitest";
import { DEFAULT_DIMS, defaultProject, defaultWalls } from "./defaults";
import { entryDoor, pickEntryDoor } from "./entry";
import { area, intersect, rect } from "./geom";
import { newOpening } from "./openings";
import { floorRegion } from "./regions";
import { neighbours, wallIds, wallSegments } from "./shape";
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
