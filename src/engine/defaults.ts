import type { Pattern, Project, ShapeKind, Surface, TileSettings, WallId, WallSettings } from "./types";
import { wallIds } from "./shape";

export const WASTE_BY_PATTERN: Record<Pattern, number> = { straight: 10, diamond: 15, herringbone: 20 };

export const DEFAULT_DIMS: Record<ShapeKind, Record<string, number>> = {
  rect: { A: 320, B: 260 },
  L: { A: 178, F: 283, C: 30, D: 127 },
  T: { A: 320, B: 260, E: 120, D: 110, G: 100 },
};

export function defaultTiles(s: Surface): TileSettings {
  const wall = s === "wall";
  return {
    a: 59.8, b: 59.8, grout: wall ? 2 : 3, pattern: "straight", start: "center", rotation: 0,
    wastePct: WASTE_BY_PATTERN.straight, breakagePct: 5, pricePerM2: 120,
    perPack: 4, // typical pack of 59.8 x 59.8 tiles = 1.43 m2
    chem: { on: true, thickness: 7, gluePerM2: wall ? 5 : 6.5, bagKg: 25, packKg: 2, bagPrice: 70, packPrice: 35 },
    look: { tileColor: wall ? "#DDDDDD" : "#BAB5B4", groutColor: "#CDD2D1", photo: null },
  };
}

export function defaultWalls(kind: ShapeKind, tileHeight: number): Record<WallId, WallSettings> {
  return Object.fromEntries(wallIds(kind).map(id => [id, { tiled: true, tileHeight, customHeight: false, openings: [] }]));
}

export function defaultProject(): Project {
  const walls = defaultWalls("L", 232);
  walls.E.openings.push({ id: "door-1", type: "door", width: 71, height: 206, fromWall: "F", offset: 0,
    sill: 0, revealDepth: 0, tiledReveal: false });
  walls.A.openings.push({ id: "window-1", type: "window", width: 83, height: 71, fromWall: "F", offset: 58,
    sill: 161, revealDepth: 18, tiledReveal: true });
  return {
    version: 1,
    defaultTileHeight: 232,
    shape: { kind: "L", dims: { ...DEFAULT_DIMS.L }, rotation: 0, roomHeight: 269 },
    walls,
    wallTiles: defaultTiles("wall"),
    floorTiles: defaultTiles("floor"),
    wallColor: "#FFFFFF",
  };
}
