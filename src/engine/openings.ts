import type { Opening, WallId } from "./types";

/** Left edge of the opening along the wall (cm), seen from inside; `left` is the wall to the left. */
export const openingX = (o: Opening, wallLength: number, left: WallId): number =>
  o.fromWall === left ? o.offset : wallLength - o.width - o.offset;

export function newOpening(type: "door" | "window", left: WallId): Opening {
  const door = type === "door";
  return { id: crypto.randomUUID(), type, width: door ? 80 : 90, height: door ? 200 : 120, fromWall: left,
    offset: 0, sill: door ? 0 : 90, revealDepth: 0, tiledReveal: !door };
}
