import type { TileSettings } from "./types";

const GROUT_DENSITY = 1.6; // kg/dm³

/** Glue and grout from the net area (cm²), with a safety margin (default 10 %). Spec 7.6. */
export function chem(netCm2: number, t: TileSettings, margin = 1.1):
  { glueKg: number; groutPerM2: number; groutKg: number; bags: number; packs: number } {
  const m2 = netCm2 / 1e4;
  const A = t.a * 10, B = t.b * 10, D = t.grout;
  const glueKg = m2 * t.chem.gluePerM2 * margin;
  const groutPerM2 = ((A + B) / (A * B)) * t.chem.thickness * D * GROUT_DENSITY;
  const groutKg = m2 * groutPerM2 * margin;
  return { glueKg, groutPerM2, groutKg, bags: Math.ceil(glueKg / t.chem.bagKg), packs: Math.ceil(groutKg / t.chem.packKg) };
}

/** Packs and m² to buy: whole packs when `perPack` is set, otherwise the pieces themselves. */
export function buy(pcs: number, t: TileSettings): { packs: number | null; m2: number } {
  const packs = t.perPack && t.perPack > 0 ? Math.ceil(pcs / t.perPack) : null;
  return { packs, m2: ((packs !== null ? packs * (t.perPack as number) : pcs) * t.a * t.b) / 1e4 };
}
