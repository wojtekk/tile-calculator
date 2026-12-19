const EPS = 1e-9;

/** `v` modulo `pitch` in [0, pitch); values within EPS of a boundary count as 0. */
function mod(v: number, pitch: number): number {
  const d = ((v % pitch) + pitch) % pitch;
  return d < EPS || pitch - d < EPS ? 0 : d;
}

/**
 * Position of the low edge of one tile on an axis (the grid repeats with pitch size + g).
 * "center": a tile centered on the middle or a joint centered on the middle, whichever
 * leaves wider edge pieces on both sides (tie: tile in the middle).
 */
export function axisOrigin(min: number, len: number, size: number, g: number, mode: "center" | "corner"): number {
  if (mode === "corner") return min;
  const pitch = size + g;
  const c = min + len / 2;
  // A tile boundary exactly on the edge (or inside the joint next to it) means a full tile, not a zero-width piece.
  const full = (d: number) => (d === 0 ? size : Math.min(d, size));
  // d = distance from the edge to the first tile start; the visible left piece is d - g.
  const left = (d: number) => (d <= g + EPS ? size : Math.min(d - g, size));
  const narrowest = (x0: number) =>
    Math.min(left(mod(x0 - min, pitch)), full(mod(min + len - x0, pitch)));
  const tileMiddle = c - size / 2;
  const joint = c + g / 2;
  return narrowest(joint) > narrowest(tileMiddle) + EPS ? joint : tileMiddle;
}
