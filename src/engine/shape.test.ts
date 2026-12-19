import { describe, expect, test } from "vitest";
import type { Rotation, Shape, ShapeKind } from "./types";
import { DEFAULT_DIMS, defaultProject } from "./defaults";
import { bboxOf, floorArea, inputDims, neighbours, outline, wallIds, wallSegments } from "./shape";

const len = (s: Shape) => Object.fromEntries(wallSegments(s).map(w => [w.id, w.length]));
const mk = (kind: ShapeKind, rotation: Rotation = 0): Shape => ({ kind, dims: DEFAULT_DIMS[kind], rotation, roomHeight: 269 });

test("rect", () => expect(len(mk("rect"))).toEqual({ A: 320, B: 260, C: 320, D: 260 }));
test("L domyślne", () => expect(len(mk("L"))).toEqual({ A: 178, B: 156, C: 30, D: 127, E: 148, F: 283 }));
test("T", () => expect(len(mk("T"))).toEqual({ A: 320, B: 260, C: 100, D: 110, E: 120, F: 110, G: 100, H: 260 }));
test("pola", () => expect([floorArea(mk("rect")), floorArea(mk("L")), floorArea(mk("T"))]).toEqual([83200, 46564, 96400]));
test("obrót zachowuje długości i zamienia obrys", () => {
  expect(len(mk("L", 90))).toEqual(len(mk("L")));
  expect(bboxOf(outline(mk("L", 90)))).toMatchObject({ w: 283, h: 178 });
});
test("sąsiedzi", () => expect(neighbours(mk("L"), "A")).toEqual(["F", "B"]));
test("domyślny projekt", () => {
  const p = defaultProject();
  expect(p.walls.E.openings[0]).toMatchObject({ type: "door", width: 71, height: 206 });
  expect(Object.values(p.walls).every(w => w.tileHeight === 232)).toBe(true);
});

describe("dodatkowe", () => {
  test("wallIds", () => expect(wallIds("T")).toEqual(["A", "B", "C", "D", "E", "F", "G", "H"]));
  test("inputDims", () => expect(inputDims("L").map(d => d.id)).toEqual(["A", "F", "C", "D"]));
  test("normalna zewnętrzna ściany A prostokąta", () => {
    const a = wallSegments(mk("rect"))[0];
    expect(a.out[0]).toBeCloseTo(0);
    expect(a.out[1]).toBeCloseTo(-1);
  });
  test("obrót 180 i 270 zachowują pole i długości", () => {
    for (const r of [180, 270] as Rotation[]) {
      expect(len(mk("T", r))).toEqual(len(mk("T")));
      expect(floorArea(mk("T", r))).toBe(96400);
    }
  });
});
