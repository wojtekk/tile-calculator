import type { Pt, Segment } from "../../engine/types";

/**
 * Is the wall between the camera and the room's interior (drawn as an outline instead of tiles)?
 * `camDir` = [sin az, cos az] points from the room centre to the camera (plan coordinates, y down).
 * A wall counts as front when it faces the camera, or stands in the near half of the room: the second
 * test catches the inner walls of an L/T notch, which face away but still block the view.
 */
export function isFrontWall(seg: Segment, azimuth: number, center: Pt): boolean {
  const cam: Pt = [Math.sin(azimuth), Math.cos(azimuth)];
  const facing = seg.out[0] * cam[0] + seg.out[1] * cam[1];
  const mx = (seg.a[0] + seg.b[0]) / 2 - center[0], my = (seg.a[1] + seg.b[1]) / 2 - center[1];
  return facing >= -0.02 || mx * cam[0] + my * cam[1] > 1;
}
