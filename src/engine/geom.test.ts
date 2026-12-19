import { describe, expect, it } from "vitest";
import { area, rect, union } from "./geom";

describe("union", () => {
  it("overlapping rectangles: area is the sum minus the overlap", () => {
    const u = union([rect(0, 0, 100, 100)], [rect(50, 50, 100, 100)]);
    expect(u).toHaveLength(1);
    expect(area(u)).toBe(10000 + 10000 - 2500);
  });
  it("empty inputs give an empty result", () => {
    expect(union([], [])).toEqual([]);
  });
});
