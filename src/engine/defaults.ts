import type { LayoutRules, Pattern, Project, RuleId, ShapeKind, Surface, TileSettings, WallId, WallSettings } from "./types";
import { DEFAULT_PRICES, type CurrencyCode } from "../config/currencies";
import { wallIds } from "./shape";

export const WASTE_BY_PATTERN: Record<Pattern, number> = { straight: 10, diamond: 15, herringbone: 20 };

export const DEFAULT_DIMS: Record<ShapeKind, Record<string, number>> = {
  rect: { A: 320, B: 260 },
  L: { A: 178, F: 283, C: 30, D: 127 },
  T: { A: 320, B: 260, E: 120, D: 110, G: 100 },
};

/** Rules each surface knows, in their default priority order. */
export const RULES_BY_SURFACE: Record<Surface, RuleId[]> = {
  floor: ["doorWall", "noNarrow", "viewAxis"],
  wall: ["noNarrow", "wallsMatchFloor"],
};
const DEFAULT_ON: RuleId[] = ["doorWall", "noNarrow"];

export function defaultRules(): LayoutRules {
  const list = (s: Surface) => RULES_BY_SURFACE[s].map(id => ({ id, on: DEFAULT_ON.includes(id) }));
  return { floor: list("floor"), wall: list("wall") };
}

export function offRules(): LayoutRules {
  const list = (s: Surface) => RULES_BY_SURFACE[s].map(id => ({ id, on: false }));
  return { floor: list("floor"), wall: list("wall") };
}

export function defaultTiles(s: Surface, currency: CurrencyCode = "PLN"): TileSettings {
  const prices = DEFAULT_PRICES[currency];
  const wall = s === "wall";
  return {
    a: 59.8, b: 59.8, grout: wall ? 2 : 3, pattern: "straight", start: "center", rotation: 0,
    wastePct: WASTE_BY_PATTERN.straight, breakagePct: 5, cutMargin: 1, pricePerM2: prices.pricePerM2,
    perPack: 4, // typical pack of 59.8 x 59.8 tiles = 1.43 m2
    chem: { on: true, thickness: 7, gluePerM2: wall ? 5 : 6.5, bagKg: 25, packKg: 2, bagPrice: prices.bagPrice, packPrice: prices.packPrice },
    look: { tileColor: wall ? "#DDDDDD" : "#BAB5B4", groutColor: "#CDD2D1", photo: null },
  };
}

export function defaultWalls(kind: ShapeKind, tileHeight: number): Record<WallId, WallSettings> {
  return Object.fromEntries(wallIds(kind).map(id => [id, { tiled: true, tileHeight, customHeight: false, openings: [] }]));
}

export function defaultProject(currency: CurrencyCode = "PLN"): Project {
  const walls = defaultWalls("L", 232);
  walls.E.openings.push({ id: "door-1", type: "door", width: 71, height: 206, fromWall: "F", offset: 0,
    sill: 0, revealDepth: 0, tiledReveal: false });
  walls.A.openings.push({ id: "window-1", type: "window", width: 83, height: 71, fromWall: "F", offset: 58,
    sill: 161, revealDepth: 18, tiledReveal: true });
  return {
    version: 1,
    currency,
    defaultTileHeight: 232,
    shape: { kind: "L", dims: { ...DEFAULT_DIMS.L }, rotation: 0, roomHeight: 269 },
    walls,
    wallTiles: defaultTiles("wall", currency),
    floorTiles: defaultTiles("floor", currency),
    wallColor: "#FFFFFF",
    layoutRules: defaultRules(),
    entryDoorId: null,
  };
}
