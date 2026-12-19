import { describe, expect, it } from "vitest";
import { defaultProject } from "../../engine/defaults";
import { bboxOf, outline, wallSegments } from "../../engine/shape";
import type { Shape } from "../../engine/types";
import { isFrontWall } from "./front";

const front = (s: Shape, az: number) => {
  const segs = wallSegments(s), b = bboxOf(outline(s));
  return segs.filter(w => isFrontWall(w, az, [b.w / 2, b.h / 2])).map(w => w.id);
};

describe("isFrontWall", () => {
  it("rect room at the start azimuth: B and C face the camera", () => {
    expect(front({ kind: "rect", dims: { A: 320, B: 260 }, rotation: 0, roomHeight: 269 }, 0.65)).toEqual(["B", "C"]);
  });
  it("default project at the start azimuth", () => {
    expect(front(defaultProject().shape, 0.65)).toEqual(["B", "C", "D", "E"]);
  });
});
