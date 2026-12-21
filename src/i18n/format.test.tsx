// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { type Fmt, makeFmt, useFmt } from "./format";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("makeFmt", () => {
  it("gives the currency symbol for field units", () => {
    expect(makeFmt("pl", "PLN").symbol).toBe("zł");
    expect(makeFmt("en", "GBP").symbol).toBe("£");
  });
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

describe("makeFmt caching", () => {
  it("reuses Intl.NumberFormat instances across calls", () => {
    const spy = vi.spyOn(Intl, "NumberFormat");
    try {
      const f = makeFmt("sv", "SEK");
      f.num(1); f.num(2); f.m2(1000); f.m2(2000); f.money(1); f.money(2);
      const first = spy.mock.calls.length;
      makeFmt("sv", "SEK").num(3);
      makeFmt("sv", "SEK").money(3);
      expect(spy.mock.calls.length).toBe(first);
    } finally { spy.mockRestore(); }
  });
});

describe("useFmt", () => {
  it("returns a stable object until language or currency changes", async () => {
    const seen: Fmt[] = [];
    function Probe({ currency }: { currency: string }) { seen.push(useFmt(currency)); return null; }
    const root = createRoot(document.createElement("div"));
    await act(async () => { root.render(<Probe currency="PLN" />); });
    await act(async () => { root.render(<Probe currency="PLN" />); });
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(seen[seen.length - 1]).toBe(seen[0]);
    await act(async () => { root.render(<Probe currency="EUR" />); });
    expect(seen[seen.length - 1]).not.toBe(seen[0]);
    await act(async () => { root.unmount(); });
  });
});
