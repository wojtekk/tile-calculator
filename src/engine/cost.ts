import { m2 as fmtM2, plN } from "./format";
import type { Results } from "./results";
import { uniqueMsgs } from "./msg";
import type { Msg, Project, Surface } from "./types";

export interface CostRow { label: "Płytki" | "Klej" | "Fuga"; qty: string; price: string; value: number | null }
export interface CostSection {
  surface: Surface; title: "Ściany" | "Podłoga"; rows: CostRow[]; total: number;
  /** The surface could not be calculated (invalid data): no rows, `issues` says why. */
  skipped: boolean; issues: Msg[];
}

const pl = (v: number): string => String(v).replace(".", ",");
const priced = (p: number | null): p is number => p !== null && p > 0;
const price = (p: number | null, unit: string): string => (priced(p) ? `${pl(p)} ${unit}` : "—");
const value = (qty: number, p: number | null): number | null => (priced(p) ? Math.round(qty * p) : null);

/** Cost table per surface; items without a price are left out of the totals. A surface that cannot be calculated is
 *  emitted as `skipped`, and then the grand total is `null` (it would only be partial). */
export function costTable(r: Results, p: Project): { sections: CostSection[]; total: number | null } {
  const sections: CostSection[] = [];
  for (const [surface, title, res, t] of [
    ["wall", "Ściany", r.walls, p.wallTiles], ["floor", "Podłoga", r.floor, p.floorTiles],
  ] as const) {
    if (!res.ok) {
      sections.push({ surface, title, rows: [], total: 0, skipped: true, issues: uniqueMsgs(res.issues.map(i => i.msg)) });
      continue;
    }
    const { packs, m2 } = res.buy;
    const tileQty = packs !== null
      ? `${packs} ${plN(packs, "paczka", "paczki", "paczek")} · ${fmtM2(m2 * 1e4)} m²`
      : `${res.layoutTotal} szt. · ${fmtM2(m2 * 1e4)} m²`;
    const rows: CostRow[] = [
      { label: "Płytki", qty: tileQty, price: price(t.pricePerM2, "zł/m²"), value: value(m2, t.pricePerM2) },
    ];
    if (t.chem.on && res.chem) {
      rows.push(
        { label: "Klej", qty: `${res.chem.bags} ${plN(res.chem.bags, "worek", "worki", "worków")} po ${pl(t.chem.bagKg)} kg`,
          price: price(t.chem.bagPrice, "zł/worek"), value: value(res.chem.bags, t.chem.bagPrice) },
        { label: "Fuga", qty: `${res.chem.packs} ${plN(res.chem.packs, "opakowanie", "opakowania", "opakowań")} po ${pl(t.chem.packKg)} kg`,
          price: price(t.chem.packPrice, "zł/op."), value: value(res.chem.packs, t.chem.packPrice) },
      );
    }
    sections.push({ surface, title, rows, total: rows.reduce((s, row) => s + (row.value ?? 0), 0), skipped: false, issues: [] });
  }
  return { sections, total: sections.some(s => s.skipped) ? null : sections.reduce((s, x) => s + x.total, 0) };
}
