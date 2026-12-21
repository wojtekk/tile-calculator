import { describe, expect, it } from "vitest";
import { makeFmt } from "./format";

describe("makeFmt", () => {
  it("formats m2 with a language-specific separator", () => {
    expect(makeFmt("pl", "PLN").m2(198929)).toBe("19,89");
    expect(makeFmt("en", "PLN").m2(198929)).toBe("19.89");
  });
  it("rounds num to one decimal by default", () => {
    expect(makeFmt("pl", "PLN").num(12.25)).toBe("12,3");
  });
  it("formats money in the given currency", () => {
    const gbp = makeFmt("en", "GBP").money(1234);
    expect(gbp).toContain("£");
    expect(gbp).toContain("1,234");
    expect(makeFmt("pl", "PLN").money(1234)).toContain("zł");
  });
  it("formats unit price with up to two decimals", () => {
    expect(makeFmt("pl", "PLN").unitPrice(12.5)).toContain("12,5");
  });
});
