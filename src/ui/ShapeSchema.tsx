import type { Pt } from "../engine/types";

/** Fits points into W x H with padding; used by the wall picker. */
export function fitPlan(pts: Pt[], W: number, H: number, pad: number) {
  const mx = Math.max(...pts.map(q => q[0])), my = Math.max(...pts.map(q => q[1]));
  const k = mx > 0 && my > 0 ? Math.min((W - 2 * pad) / mx, (H - 2 * pad) / my) : 1;
  const ox = (W - mx * k) / 2, oy = (H - my * k) / 2;
  return (q: Pt): Pt => [ox + q[0] * k, oy + q[1] * k];
}
