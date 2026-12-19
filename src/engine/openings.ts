import type { Opening, WallId } from "./types";

/** Left edge of the opening along the wall (cm), seen from inside; `left` is the wall to the left. */
export const openingX = (o: Opening, wallLength: number, left: WallId): number =>
  o.fromWall === left ? o.offset : wallLength - o.width - o.offset;

export function newOpening(type: Opening["type"], left: WallId): Opening {
  if (type === "zone") {
    return { id: crypto.randomUUID(), type, width: 90, height: 200, fromWall: left,
      offset: 0, sill: 0, revealDepth: 0, tiledReveal: true, tiled: true };
  }
  const door = type === "door";
  return { id: crypto.randomUUID(), type, width: door ? 80 : 90, height: door ? 200 : 120, fromWall: left,
    offset: 0, sill: door ? 0 : 90, revealDepth: 0, tiledReveal: !door };
}

/** Whether the opening is cut out of the tiled region: doors, windows and untiled zones. */
export const isCutting = (o: Opening): boolean => o.type !== "zone" || o.tiled === false;
