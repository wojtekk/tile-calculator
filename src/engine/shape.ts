import type { Pt, Ring, Segment, Shape, ShapeKind, WallId } from "./types";
import { round1 } from "./format";

const WALL_COUNT: Record<ShapeKind, number> = { rect: 4, L: 6, T: 8 };

const DIM_FIELDS: Record<ShapeKind, [WallId, string][]> = {
  rect: [["A", "dims.width"], ["B", "dims.depth"]],
  L: [["A", "dims.width"], ["F", "dims.depth"], ["C", "dims.notchWidth"], ["D", "dims.notchDepth"]],
  T: [["A", "dims.beamWidth"], ["B", "dims.beamDepth"], ["E", "dims.stemWidth"], ["D", "dims.stemLength"], ["G", "dims.stemOffset"]],
};

export const wallIds = (kind: ShapeKind): WallId[] =>
  Array.from({ length: WALL_COUNT[kind] }, (_, i) => String.fromCharCode(65 + i));

export const inputDims = (kind: ShapeKind): { id: WallId; labelKey: string }[] =>
  DIM_FIELDS[kind].map(([id, labelKey]) => ({ id, labelKey }));

function basePoly(shape: Shape): Ring {
  const d = shape.dims;
  switch (shape.kind) {
    case "rect": return [[0, 0], [d.A, 0], [d.A, d.B], [0, d.B]];
    case "L": return [[0, 0], [d.A, 0], [d.A, d.F - d.D], [d.A - d.C, d.F - d.D], [d.A - d.C, d.F], [0, d.F]];
    case "T": return [[0, 0], [d.A, 0], [d.A, d.B], [d.G + d.E, d.B], [d.G + d.E, d.B + d.D],
      [d.G, d.B + d.D], [d.G, d.B], [0, d.B]];
  }
}

/** Base polygon rotated clockwise by `rotation` and moved so min x/y = 0. Vertex order is kept. */
export function outline(shape: Shape): Ring {
  let p = basePoly(shape);
  for (let r = 0; r < shape.rotation / 90; r++) p = p.map(([x, y]): Pt => [-y, x]);
  const mx = Math.min(...p.map(q => q[0]));
  const my = Math.min(...p.map(q => q[1]));
  return p.map(([x, y]): Pt => [x - mx, y - my]);
}

export function wallSegments(shape: Shape): Segment[] {
  const p = outline(shape);
  return p.map((a, i) => {
    const b = p[(i + 1) % p.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    return { id: String.fromCharCode(65 + i), a, b, length: round1(len), out: [dy / len, -dx / len] };
  });
}

/** [left, right] as seen from inside: previous and next wall. */
export function neighbours(shape: Shape, id: WallId): [WallId, WallId] {
  const n = WALL_COUNT[shape.kind];
  const i = id.charCodeAt(0) - 65;
  return [String.fromCharCode(65 + (i + n - 1) % n), String.fromCharCode(65 + (i + 1) % n)];
}

/** Floor area in cm² (shoelace). */
export function floorArea(shape: Shape): number {
  const p = outline(shape);
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

export function bboxOf(ring: Ring) {
  const xs = ring.map(q => q[0]), ys = ring.map(q => q[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}
