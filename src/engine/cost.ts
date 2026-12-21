import type { Results } from "./results";
import { uniqueMsgs } from "./msg";
import type { Msg, Project, Surface } from "./types";

/** One priced item. The UI builds the quantity text from `qty`, `unit`, `m2` and `kgPer`, the price from `unitPrice`. */
export interface CostRow {
  item: "tiles" | "glue" | "grout";
  qty: number;
  unit: "packs" | "pcs" | "bags" | "chemPacks";
  /** Tiles only: area to buy in m². */
  m2?: number;
  /** Glue and grout only: kg in one bag / pack. */
  kgPer?: number;
  unitPrice: number | null;
  value: number | null;
}
export interface CostSection {
  surface: Surface; rows: CostRow[]; total: number;
  /** The surface could not be calculated (invalid data): no rows, `issues` says why. */
  skipped: boolean; issues: Msg[];
}

const priced = (p: number | null): p is number => p !== null && p > 0;
const unitPrice = (p: number | null): number | null => (priced(p) ? p : null);
const value = (qty: number, p: number | null): number | null => (priced(p) ? Math.round(qty * p) : null);

/** Cost table per surface; items without a price are left out of the totals. A surface that cannot be calculated is
 *  emitted as `skipped`, and then the grand total is `null` (it would only be partial). */
export function costTable(r: Results, p: Project): { sections: CostSection[]; total: number | null } {
  const sections: CostSection[] = [];
  for (const [surface, res, t] of [
    ["wall", r.walls, p.wallTiles], ["floor", r.floor, p.floorTiles],
  ] as const) {
    if (!res.ok) {
      sections.push({ surface, rows: [], total: 0, skipped: true, issues: uniqueMsgs(res.issues.map(i => i.msg)) });
      continue;
    }
    const { packs, m2 } = res.buy;
    const rows: CostRow[] = [
      { item: "tiles", qty: packs !== null ? packs : res.layoutTotal, unit: packs !== null ? "packs" : "pcs", m2,
        unitPrice: unitPrice(t.pricePerM2), value: value(m2, t.pricePerM2) },
    ];
    if (t.chem.on && res.chem) {
      rows.push(
        { item: "glue", qty: res.chem.bags, unit: "bags", kgPer: t.chem.bagKg,
          unitPrice: unitPrice(t.chem.bagPrice), value: value(res.chem.bags, t.chem.bagPrice) },
        { item: "grout", qty: res.chem.packs, unit: "chemPacks", kgPer: t.chem.packKg,
          unitPrice: unitPrice(t.chem.packPrice), value: value(res.chem.packs, t.chem.packPrice) },
      );
    }
    sections.push({ surface, rows, total: rows.reduce((s, row) => s + (row.value ?? 0), 0), skipped: false, issues: [] });
  }
  return { sections, total: sections.some(s => s.skipped) ? null : sections.reduce((s, x) => s + x.total, 0) };
}
