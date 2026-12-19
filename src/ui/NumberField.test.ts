import { describe, expect, it } from "vitest";
import { commitText, formatNumber } from "./NumberField";
import { chipHeights } from "./HeightSuggest";

describe("commitText", () => {
  it("accepts comma and dot decimals, rounded to 0.1", () => {
    expect(commitText("59,8", 0, false)).toEqual({ ok: true, value: 59.8 });
    expect(commitText("59.84", 0, false)).toEqual({ ok: true, value: 59.8 });
    expect(commitText(" 269 ", 0, false)).toEqual({ ok: true, value: 269 });
  });
  it("accepts a trailing comma while typing", () => {
    expect(commitText("59,", 0, false)).toEqual({ ok: true, value: 59 });
  });
  it("rejects empty text unless allowed", () => {
    expect(commitText("", 0, false)).toEqual({ ok: false });
    expect(commitText("  ", 0, true)).toEqual({ ok: true, value: null });
  });
  it("rejects garbage and non-finite numbers", () => {
    for (const t of ["abc", "1e3", "NaN", "Infinity", "1,2,3", "-", "9".repeat(400)]) {
      expect(commitText(t, 0, true)).toEqual({ ok: false });
    }
  });
  it("enforces min after rounding and never returns -0", () => {
    expect(commitText("0,04", 0.1, false)).toEqual({ ok: false });
    expect(commitText("0,1", 0.1, false)).toEqual({ ok: true, value: 0.1 });
    expect(commitText("-5", 0, false)).toEqual({ ok: false });
    const zero = commitText("-0,01", 0, false);
    expect(zero.ok && Object.is(zero.value, 0)).toBe(true);
  });
});

describe("formatNumber", () => {
  it("uses a decimal comma and no grouping", () => {
    expect(formatNumber(59.8)).toBe("59,8");
    expect(formatNumber(1234)).toBe("1234");
  });
});

describe("chipHeights", () => {
  it("keeps only positive heights within the room", () => {
    expect(chipHeights({ kind: "cut", strip: 52, down: 179.8, up: 239.8 }, 269)).toEqual([179.8, 239.8]);
    expect(chipHeights({ kind: "cut", strip: 5, down: -0.2, up: 59.8 }, 269)).toEqual([59.8]);
    expect(chipHeights({ kind: "cut", strip: 52, down: 179.8, up: null }, 269)).toEqual([179.8]);
    expect(chipHeights({ kind: "cut", strip: 52, down: 179.8, up: 239.8 }, 200)).toEqual([179.8]);
  });
  it("is empty without a cut hint", () => {
    expect(chipHeights(null, 269)).toEqual([]);
    expect(chipHeights({ kind: "whole", rows: 4 }, 269)).toEqual([]);
  });
});
