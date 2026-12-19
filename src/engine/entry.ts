import type { EntryDoor } from "./layout/rules";
import { openingX } from "./openings";
import { bboxOf, neighbours, outline, wallSegments, wallIds } from "./shape";
import type { Opening, Project, WallId } from "./types";

/** The entry door: the one with id `entryDoorId`, else (also for a stale id) the first door by wall order. */
export function pickEntryDoor(p: Project): { wallId: WallId; opening: Opening } | null {
  const doors = wallIds(p.shape.kind).flatMap(wallId =>
    (p.walls[wallId]?.openings ?? []).filter(o => o.type === "door").map(opening => ({ wallId, opening })));
  return doors.find(d => d.opening.id === p.entryDoorId) ?? doors[0] ?? null;
}

/** Entry door wall in floor-region coordinates (y up). */
export function entryDoor(p: Project): EntryDoor | null {
  const d = pickEntryDoor(p);
  if (!d) return null;
  const seg = wallSegments(p.shape).find(s => s.id === d.wallId);
  if (!seg) return null;
  const H = bboxOf(outline(p.shape)).h;
  const along = openingX(d.opening, seg.length, neighbours(p.shape, d.wallId)[0]) + d.opening.width / 2;
  const t = along / seg.length;
  const cx = seg.a[0] + (seg.b[0] - seg.a[0]) * t;
  const cy = H - (seg.a[1] + (seg.b[1] - seg.a[1]) * t);
  const [nx, ny] = seg.out;
  // Walls are axis-aligned; the outward normal in floor coordinates is (nx, -ny).
  return Math.abs(nx) > Math.abs(ny)
    ? { axis: "x", line: cx, interiorPositive: nx < 0, centre: cy }
    : { axis: "y", line: cy, interiorPositive: -ny < 0, centre: cx };
}
