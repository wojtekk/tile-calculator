import type { CurrencyCode } from "../config/currencies";
export type WallId = string;
export type ShapeKind = "rect" | "L" | "T";
export type Rotation = 0 | 90 | 180 | 270;
export type Pt = [number, number];
export type Ring = Pt[];
export type Poly = Ring[]; // [outline, ...holes] — polygon-clipping format
export type MultiPoly = Poly[];
export interface Shape { kind: ShapeKind; dims: Record<string, number>; rotation: Rotation; roomHeight: number }
export interface Opening { id: string; type: "door" | "window" | "zone"; width: number; height: number;
  fromWall: WallId; offset: number; sill: number; revealDepth: number; tiledReveal: boolean;
  /** Only for `zone`: whether the zone is tiled (true) or a cut-out (false). */
  tiled?: boolean }
export interface WallSettings { tiled: boolean; tileHeight: number; customHeight: boolean; openings: Opening[] }
export type Pattern = "straight" | "diamond" | "herringbone";
export type Surface = "wall" | "floor";
export interface Chem { on: boolean; thickness: number; gluePerM2: number; bagKg: number; packKg: number;
  bagPrice: number | null; packPrice: number | null }
export interface Look { tileColor: string; groutColor: string; photo: string | null }
export interface TileSettings { a: number; b: number; grout: number; pattern: Pattern; start: "center" | "corner"; startV?: "floor" | "top";
  rotation: 0 | 90; wastePct: number; breakagePct: number; cutMargin: number; pricePerM2: number | null; perPack: number | null;
  chem: Chem; look: Look }
export type RuleId = "doorWall" | "noNarrow" | "viewAxis" | "wallsMatchFloor";
export interface RuleState { id: RuleId; on: boolean }
export interface LayoutRules { floor: RuleState[]; wall: RuleState[] }
export interface Project { version: 1; currency: CurrencyCode; shape: Shape; defaultTileHeight: number; walls: Record<WallId, WallSettings>;
  wallTiles: TileSettings; floorTiles: TileSettings; wallColor: string;
  layoutRules: LayoutRules; entryDoorId: string | null }
export interface Segment { id: WallId; a: Pt; b: Pt; length: number; out: Pt }

/** A message as data: a locale key plus interpolation params. The UI renders it with `t(key, params)`. */
export type Msg = { key: string; params?: Record<string, string | number> };
