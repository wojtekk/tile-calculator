import { describe, expect, it } from "vitest";
import { cm, edgeLabel, fitFrame, mergePieces, polyPath } from "./svg";

const pad = { l: 10, r: 10, t: 10, b: 10 };

describe("fitFrame", () => {
  it("flips y and keeps the aspect ratio", () => {
    const f = fitFrame(100, 50, pad, 120, 80);
    expect(f.sc).toBeCloseTo(1);
    expect(f.X(0)).toBeCloseTo(10);
    expect(f.X(100)).toBeCloseTo(110);
    expect(f.Y(0)).toBeCloseTo(65); // box 50 high centred in 60 available
    expect(f.Y(50)).toBeCloseTo(15);
  });
  it("is limited by the tighter axis and centres the other", () => {
    const f = fitFrame(100, 200, pad, 120, 120);
    expect(f.sc).toBeCloseTo(0.5);
    expect(f.X(0)).toBeCloseTo(35);
    expect(f.Y(0)).toBeCloseTo(110);
  });
  it("does not divide by zero for an empty box", () => {
    expect(fitFrame(0, 0, pad).sc).toBe(1);
  });
});

describe("polyPath", () => {
  it("writes every ring as a closed sub-path", () => {
    const f = fitFrame(10, 10, { l: 0, r: 0, t: 0, b: 0 }, 10, 10);
    const d = polyPath(f, [[[0, 0], [10, 0], [10, 10], [0, 10]], [[2, 2], [4, 2], [4, 4]]]);
    expect(d).toBe("M0,10L10,10L10,0L0,0ZM2,8L4,8L4,6Z");
  });
});

describe("labels", () => {
  it("formats cm with a decimal comma", () => {
    expect(cm(59.8)).toBe("59,8");
    expect(cm(232)).toBe("232");
  });
  it("offsets the label outward from the edge midpoint", () => {
    expect(edgeLabel([0, 0], [100, 0], [0, -1], 16)).toEqual([50, -16]);
  });
});

describe("mergePieces", () => {
  const f = fitFrame(10, 10, { l: 0, r: 0, t: 0, b: 0 }, 10, 10);
  const sq = (x: number): [number, number][][] => [[[x, 0], [x + 2, 0], [x + 2, 2], [x, 2]]];
  it("concatenates paths per class and counts pieces", () => {
    const r = mergePieces(f, [{ poly: sq(0), whole: true }, { poly: sq(4), whole: true }, { poly: sq(8), whole: false }]);
    expect(r.whole.count).toBe(2);
    expect(r.whole.d).toBe(polyPath(f, sq(0)) + polyPath(f, sq(4)));
    expect(r.cut).toEqual({ d: polyPath(f, sq(8)), count: 1 });
  });
  it("returns empty paths for no pieces", () => {
    expect(mergePieces(f, [])).toEqual({ whole: { d: "", count: 0 }, cut: { d: "", count: 0 } });
  });
});
