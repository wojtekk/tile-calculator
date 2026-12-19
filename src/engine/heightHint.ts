import { round1 } from "./format";
import { tileDims } from "./layout";
import type { TileSettings } from "./types";

export type HeightHint =
  | { kind: "whole"; rows: number }
  | { kind: "cut"; strip: number; down: number; up: number | null }
  | null;

/** Tile heights that give whole rows (no cut in the top row); only for the straight pattern. */
export function heightHint(tileHeight: number, roomHeight: number, t: TileSettings): HeightHint {
  if (t.pattern !== "straight") return null;
  const { h, g } = tileDims(t);
  const row = h + g;
  const n = Math.floor((tileHeight + g) / row);
  const rest = tileHeight - n * row;
  if (rest < 1) return { kind: "whole", rows: n };
  const down = round1(n * row - g);
  const up = round1((n + 1) * row - g);
  return { kind: "cut", strip: round1(rest), down, up: up > roomHeight ? null : up };
}
