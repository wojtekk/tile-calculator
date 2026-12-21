import { describe, expect, test } from "vitest";
import { areaMethod } from "./areaMethod";
import { buy, chem } from "./chem";
import { costTable } from "./cost";
import { defaultProject, defaultTiles } from "./defaults";
import { heightHint } from "./heightHint";
import type { Results, SurfaceResult } from "./results";

const W = defaultTiles("wall"), F = defaultTiles("floor");

describe("areaMethod", () => {
  test("ściany i podłoga domyślnego projektu", () => {
    expect(areaMethod(198929, W)).toBe(61);
    expect(areaMethod(46564, F)).toBe(15);
  });
});

describe("heightHint", () => {
  test("pas przy suficie", () =>
    expect(heightHint(232, 269, W)).toEqual({ kind: "cut", strip: 52, down: 179.8, up: 239.8 }));
  test("same całe rzędy", () => expect(heightHint(239.8, 269, W)).toEqual({ kind: "whole", rows: 4 }));
  test("up ponad wysokość pomieszczenia → null", () => expect(heightHint(260, 269, W)).toMatchObject({ up: null }));
  test("karo → null", () => expect(heightHint(232, 269, { ...W, pattern: "diamond" })).toBeNull());
  test("jodełka → null", () => expect(heightHint(232, 269, { ...W, pattern: "herringbone", b: 30 })).toBeNull());
});

describe("chem", () => {
  test("domyślne ściany", () => {
    const c = chem(198929, W);
    expect(c.glueKg).toBeCloseTo(109.4, 1);
    expect(c.bags).toBe(5);
    expect(c.groutPerM2).toBeCloseTo(0.075, 3);
    expect(c.groutKg).toBeCloseTo(1.64, 2);
    expect(c.packs).toBe(1);
  });
  test("bez zapasu, inna płytka", () => {
    const ext = chem(247800, { ...W, a: 60, b: 60, chem: { ...W.chem, thickness: 8, gluePerM2: 3.5 } }, 1);
    expect(ext.groutKg).toBeCloseTo(2.1, 1);
    expect(Math.round(ext.glueKg)).toBe(87);
  });
});

describe("buy", () => {
  test("pełne paczki", () => {
    const r = buy(172, { ...W, perPack: 8 });
    expect(r.packs).toBe(22);
    expect(r.m2).toBeCloseTo(62.94, 2);
  });
  test("domyślna paczka 4", () => {
    const r = buy(73, W);
    expect(r.packs).toBe(19);
    expect(r.m2).toBeCloseTo(27.18, 2);
  });
  test("bez sztuk w paczce", () => {
    const r = buy(10, { ...W, perPack: null });
    expect(r.packs).toBeNull();
    expect(r.m2).toBeCloseTo(10 * 59.8 * 59.8 / 1e4, 6);
  });
});

function surf(t: typeof W, pcs: number, net: number): SurfaceResult {
  return { ok: true, netCm2: net, whole: pcs, cut: 0, cutTiles: 0, fromOffcuts: 0, revealTiles: 0, layoutSum: pcs, layoutTotal: pcs, areaPcs: pcs,
    diffPcs: 0, diffPct: 0, buy: buy(pcs, t), chem: t.chem.on ? chem(net, t) : null, narrow: 0, warnings: [] };
}

describe("costTable", () => {
  const p = defaultProject();
  p.wallTiles = { ...W, perPack: 8 };
  p.floorTiles = { ...F, pricePerM2: null };
  const r: Results = { walls: surf(p.wallTiles, 172, 198929), floor: surf(p.floorTiles, 73, 46564) };
  const t = costTable(r, p);

  test("ściany", () => {
    const s = t.sections[0];
    expect(s.surface).toBe("wall");
    expect(s.title).toBe("Ściany");
    expect(s.rows.map(x => x.value)).toEqual([7553, 350, 35]);
    expect(s.total).toBe(7938);
    expect(s.rows[0]).toMatchObject({ label: "Płytki", qty: "22 paczki · 62,94 m²", price: "120 zł/m²" });
    expect(s.rows[1]).toMatchObject({ label: "Klej", qty: "5 worków po 25 kg", price: "70 zł/worek" });
    expect(s.rows[2]).toMatchObject({ label: "Fuga", qty: "1 opakowanie po 2 kg", price: "35 zł/op." });
  });
  test("podłoga bez ceny płytek", () => {
    const s = t.sections[1];
    expect(s.title).toBe("Podłoga");
    expect(s.rows[0].value).toBeNull();
    expect(s.rows[0].price).toBe("—");
    expect(s.total).toBe(175);
  });
  test("suma całości", () => expect(t.total).toBe(7938 + 140 + 35));
  test("cena 0 = brak ceny", () => {
    const free = { ...p.wallTiles, pricePerM2: 0 };
    const z = costTable({ ...r, walls: surf(free, 172, 198929) }, { ...p, wallTiles: free });
    expect(z.sections[0].rows[0].value).toBeNull();
  });
  test("bez kleju i fugi — brak wierszy", () => {
    const off = { ...p.wallTiles, chem: { ...p.wallTiles.chem, on: false } };
    const z = costTable({ ...r, walls: surf(off, 172, 198929) }, { ...p, wallTiles: off });
    expect(z.sections[0].rows.map(x => x.label)).toEqual(["Płytki"]);
  });
  test("powierzchnia bez wyniku: sekcja „nie policzono”, suma całości to null", () => {
    const issue = { scope: "wall" as const, msg: { key: "errors.openingOutside" } };
    const z = costTable({ ...r, walls: { ok: false, issues: [issue, issue] } }, p);
    expect(z.sections.map(s => s.surface)).toEqual(["wall", "floor"]);
    expect(z.sections[0]).toMatchObject({ skipped: true, rows: [], issues: [{ key: "errors.openingOutside" }] });
    expect(z.sections[1].skipped).toBe(false);
    expect(z.total).toBeNull();
  });
});
