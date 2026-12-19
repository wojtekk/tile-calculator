import type { Poly, Pt, Ring } from "../engine/types";
import { round1 } from "../engine/format";

export const VIEW_W = 800;
export const VIEW_H = 560;

export const INK = "#22272B";
export const PENCIL = "#69737A";
export const COBALT = "#1E3A9E";
export const CUT = "#DCE2F2";
export const NARROW = "#D0342C";
export const OPENING_FILL = "#F4F6F6";

export interface Frame { sc: number; X(x: number): number; Y(y: number): number }
export interface Pad { l: number; r: number; t: number; b: number }

/**
 * Scale and mapping that fit a `w` x `h` cm box (y up, origin bottom-left) into the SVG view, centred inside `pad`.
 * Y flips the axis: model y grows upwards, SVG y downwards.
 */
export function fitFrame(w: number, h: number, pad: Pad, viewW = VIEW_W, viewH = VIEW_H): Frame {
  const availW = viewW - pad.l - pad.r, availH = viewH - pad.t - pad.b;
  const sc = w > 0 && h > 0 ? Math.min(availW / w, availH / h) : 1;
  const x0 = pad.l + (availW - w * sc) / 2;
  const y0 = viewH - pad.b - (availH - h * sc) / 2; // SVG y of model y = 0
  return { sc, X: x => x0 + x * sc, Y: y => y0 - y * sc };
}

const pt = (f: Frame, [x, y]: Pt): string => `${round1(f.X(x) * 10) / 10},${round1(f.Y(y) * 10) / 10}`;
const ringPath = (f: Frame, ring: Ring): string => "M" + ring.map(p => pt(f, p)).join("L") + "Z";

/** SVG path data for a polygon (outline plus holes; draw with fill-rule evenodd). */
export const polyPath = (f: Frame, poly: Poly): string => poly.map(r => ringPath(f, r)).join("");

/** "59,8" style number, as shown in labels. */
export const cm = (v: number): string => String(round1(v)).replace(".", ",");

/** Label position `gap` px outside the edge a-b; `out` is the outward unit normal in screen axes (y down). */
export function edgeLabel(a: Pt, b: Pt, out: Pt, gap: number): Pt {
  return [(a[0] + b[0]) / 2 + out[0] * gap, (a[1] + b[1]) / 2 + out[1] * gap];
}

export interface MergedPieces { d: string; count: number }

/** One path string per class: all whole pieces together and all cut pieces together (pieces do not overlap, so evenodd is safe). */
export function mergePieces(f: Frame, pieces: { poly: Poly; whole: boolean }[]): { whole: MergedPieces; cut: MergedPieces } {
  const out = { whole: { d: "", count: 0 }, cut: { d: "", count: 0 } };
  for (const p of pieces) {
    const m = p.whole ? out.whole : out.cut;
    m.d += polyPath(f, p.poly);
    m.count++;
  }
  return out;
}
