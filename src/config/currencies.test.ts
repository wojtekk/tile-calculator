import { describe, expect, it } from "vitest";
import { CURRENCIES, DEFAULT_PRICES, detectCurrency, isCurrency } from "./currencies";

describe("detectCurrency", () => {
  it.each([
    [["en-GB"], "GBP"], [["en"], "USD"], [["fr-FR"], "EUR"], [["pl"], "PLN"], [["sv"], "SEK"],
    [["nb-NO"], "NOK"], [["da"], "DKK"], [["de-CH"], "CHF"], [["cs"], "CZK"], [["de-DE"], "EUR"],
    [["ja-JP"], "EUR"], [[], "EUR"], [["fr"], "EUR"], [[""], "EUR"], [["x-pig-latin"], "EUR"],
    [["en-GB", "pl"], "GBP"],
  ])("%j -> %s", (langs, want) => {
    expect(detectCurrency(langs as string[])).toBe(want);
  });
});

describe("currencies", () => {
  it("isCurrency accepts only known codes", () => {
    expect(isCurrency("SEK")).toBe(true);
    expect(isCurrency("JPY")).toBe(false);
    expect(isCurrency(undefined)).toBe(false);
  });
  it("every currency has positive default prices", () => {
    for (const c of CURRENCIES) {
      const p = DEFAULT_PRICES[c];
      expect(p.pricePerM2).toBeGreaterThan(0);
      expect(p.bagPrice).toBeGreaterThan(0);
      expect(p.packPrice).toBeGreaterThan(0);
    }
    expect(DEFAULT_PRICES.PLN).toEqual({ pricePerM2: 120, bagPrice: 70, packPrice: 35 });
  });
});
