import type { TFunction } from "i18next";
import type { SurfaceReport, WallSurface } from "../engine/areas";
import type { Fmt } from "../i18n/format";

export interface ListRow { kind: "wall" | "sub" | "off" | "sum"; name: string; size: string; area: string }

/** Rows of the surface list (walls with openings and reveals, floor, totals), text from `t` and numbers from `f`. */
export function listRows(r: SurfaceReport, t: TFunction, f: Fmt): ListRow[] {
  const rows: ListRow[] = [];
  const num = f.num;
  const stripRow = (w: WallSurface, id: string, label: string): void => {
    const mine = w.strips.filter(s => s.openingId === id);
    if (mine.length === 0) return;
    const sides = mine.filter(s => s.kind === "side");
    const parts = [
      ...(sides.length ? [`${sides.length} × ${num(sides[0].length)} × ${num(sides[0].depth)}`] : []),
      ...mine.filter(s => s.kind !== "side").map(s => `${num(s.length)} × ${num(s.depth)}`),
    ];
    const area = mine.reduce((s, x) => s + x.length * x.depth, 0);
    rows.push({ kind: "sub", name: t("list.reveal", { label }), size: parts.join(" + "), area: "+" + f.m2(area) });
  };
  for (const w of r.walls) {
    const name = t("list.wall", { id: w.id });
    if (!w.tiled) {
      rows.push({ kind: "off", name, size: t("list.lengthCm", { len: num(w.length) }), area: t("list.untiled") });
      if (!w.hasTiles) continue;
    } else {
      rows.push({ kind: "wall", name, size: `${num(w.length)} × ${num(w.tileHeight)}`, area: f.m2(w.gross) });
    }
    for (const z of w.zones) {
      rows.push({ kind: "sub", name: t("list.zoneAdd"), size: `${num(z.width)} × ${num(z.height)}`, area: "+" + f.m2(z.area) });
      stripRow(w, z.openingId, t("opening.zone"));
    }
    for (const c of w.cuts) {
      const label = t(`opening.${c.type}`);
      rows.push({ kind: "sub", name: t("list.cut", { label }), size: `${num(c.width)} × ${num(c.tiledHeight)}`, area: "−" + f.m2(c.area) });
      stripRow(w, c.openingId, label);
    }
    if (w.net !== w.gross || !w.tiled) rows.push({ kind: "sub", name: t("list.net"), size: "", area: f.m2(w.net) });
  }
  rows.push({ kind: "sum", name: t("list.wallsTotal"), size: "", area: f.m2(r.wallsNet) });
  rows.push({ kind: "wall", name: t("list.floor"), size: t("list.floorSize", { w: num(r.floorBox.w), h: num(r.floorBox.h) }), area: f.m2(r.floor) });
  rows.push({ kind: "sum", name: t("list.total"), size: "", area: f.m2(r.wallsNet + r.floor) });
  return rows;
}
