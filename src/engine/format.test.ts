import { describe, expect, it } from "vitest";
import { parseNumber, round1 } from "./format";

describe("format", () => {
  it("parseNumber", () => {
    expect(parseNumber("59,8")).toBe(59.8);
    expect(parseNumber("59.8")).toBe(59.8);
    expect(parseNumber(" 232 ")).toBe(232);
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("   ")).toBeNull();
    expect(parseNumber("2,5,1")).toBeNaN();
    expect(parseNumber("abc")).toBeNaN();
  });
  it("round1", () => {
    expect(round1(179.80000001)).toBe(179.8);
  });
});
