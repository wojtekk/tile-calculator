import { m2, plN } from "../engine/format";
import type { Pattern, TileSettings } from "../engine/types";

const WASTE_RANGE: Record<Pattern, string> = { straight: "5–10", diamond: "15–20", herringbone: "15–25" };

/** Hint under the waste field: range of the guides for the pattern (spec 7.3). */
export const wasteHint = (pattern: Pattern): string =>
  `Poradniki: ${WASTE_RANGE[pattern]} %. W małych pomieszczeniach bierz górną granicę.`;

/** "1,43 m² w paczce", or null when tiles are not counted in packs. */
export function packNote(t: Pick<TileSettings, "a" | "b" | "perPack">): string | null {
  return t.perPack && t.perPack > 0 ? `${m2(t.perPack * t.a * t.b)} m² w paczce` : null;
}

const plain = (v: number): string => v.toLocaleString("pl-PL", { maximumFractionDigits: 1, useGrouping: false });

/** kg as "109,4 kg". */
export const kgText = (kg: number): string => `${plain(kg)} kg`;

/** "5 worków (109,4 kg)". */
export const glueText = (bags: number, kg: number): string =>
  `${bags} ${plN(bags, "worek", "worki", "worków")} (${kgText(kg)})`;

/** "1 opakowanie (1,6 kg)". */
export const groutText = (packs: number, kg: number): string =>
  `${packs} ${plN(packs, "opakowanie", "opakowania", "opakowań")} (${kgText(kg)})`;

/** "3 paczki". */
export const packsText = (packs: number): string => `${packs} ${plN(packs, "paczka", "paczki", "paczek")}`;

/** Difference of the layout count against the area method: "+10 szt. (+6 %)". */
export function diffText(diffPcs: number, diffPct: number): string {
  const sign = diffPcs > 0 ? "+" : diffPcs < 0 ? "−" : "";
  return `${sign}${Math.abs(diffPcs)} szt. (${sign}${Math.abs(Math.round(diffPct))} %)`;
}

/** Adhesive suggestion by the tile's longer side: bigger tiles need a deeper notched trowel (same text as the mockup). */
export function glueHint(a: number, b: number): string {
  const L = Math.max(a, b);
  const [trowel, kg] = L <= 20 ? ["6 mm", "2,5–3"] : L <= 40 ? ["8 mm", "3,5–4"] : L <= 60 ? ["10–12 mm", "5–6"] : ["12 mm", "7–8"];
  return `Dla płytki ${plain(L)} cm paca zębata ${trowel}, zwykle ${kg} kg/m². Duży format na podłodze kładź metodą kombinowaną (klej na podłoże i na płytkę), wtedy zużycie rośnie o około 1,5 kg/m². Do kleju i fugi doliczamy 10 % zapasu.`;
}
