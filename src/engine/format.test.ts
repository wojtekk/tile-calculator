import { describe, expect, it } from "vitest";
import { m2, parseNumber, plN, round1, zl } from "./format";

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
  it("m2", () => {
    expect(m2(198929)).toBe("19,89");
  });
  it("zl", () => {
    expect(zl(10516).replace(/\s/g, " ")).toBe("10 516 zł");
  });
  it("plN", () => {
    expect(["1", "22", "7", "12"].map((n) => plN(+n, "paczka", "paczki", "paczek"))).toEqual([
      "paczka",
      "paczki",
      "paczek",
      "paczek",
    ]);
  });
});
