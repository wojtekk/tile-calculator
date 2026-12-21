import type { TFunction } from "i18next";
import type { Pattern, TileSettings } from "../engine/types";
import type { Fmt } from "../i18n/format";

const WASTE_RANGE: Record<Pattern, string> = { straight: "5–10", diamond: "15–20", herringbone: "15–25" };

/** Hint under the waste field: range of the guides for the pattern (spec 7.3). */
export const wasteHint = (t: TFunction, pattern: Pattern): string => t("results.wasteHint", { range: WASTE_RANGE[pattern] });

/** "1,43 m² w paczce", or null when tiles are not counted in packs. */
export function packNote(t: TFunction, f: Fmt, tiles: Pick<TileSettings, "a" | "b" | "perPack">): string | null {
  return tiles.perPack && tiles.perPack > 0 ? t("results.perPack", { m2: f.m2(tiles.perPack * tiles.a * tiles.b) }) : null;
}

/** kg as "109,4 kg". */
export const kgText = (f: Fmt, kg: number): string => `${f.num(kg)} kg`;

/** "5 worków (109,4 kg)". */
export const glueText = (t: TFunction, f: Fmt, bags: number, kg: number): string =>
  `${t("units.bags", { count: bags })} (${kgText(f, kg)})`;

/** "1 opakowanie (1,6 kg)". */
export const groutText = (t: TFunction, f: Fmt, packs: number, kg: number): string =>
  `${t("units.chemPacks", { count: packs })} (${kgText(f, kg)})`;

/** "3 paczki". */
export const packsText = (t: TFunction, packs: number): string => t("units.packs", { count: packs });

/** Difference of the layout count against the area method: "+10 szt. (+6 %)". */
export function diffText(t: TFunction, diffPcs: number, diffPct: number): string {
  const sign = diffPcs > 0 ? "+" : diffPcs < 0 ? "−" : "";
  return t("results.diff", { pcs: `${sign}${Math.abs(diffPcs)}`, pct: `${sign}${Math.abs(Math.round(diffPct))}` });
}

/** Adhesive suggestion by the tile's longer side: bigger tiles need a deeper notched trowel (same text as the mockup). */
export function glueHint(t: TFunction, f: Fmt, a: number, b: number): string {
  const L = Math.max(a, b);
  const [trowel, from, to] = L <= 20 ? ["6", 2.5, 3] : L <= 40 ? ["8", 3.5, 4] : L <= 60 ? ["10–12", 5, 6] : ["12", 7, 8];
  return t("results.glueHint", { len: f.num(L), trowel, from: f.num(from), to: f.num(to) });
}
