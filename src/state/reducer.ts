import type { CurrencyCode } from "../config/currencies";
import { DEFAULT_DIMS, defaultProject, defaultWalls, WASTE_BY_PATTERN } from "../engine/defaults";
import { newOpening } from "../engine/openings";
import { neighbours } from "../engine/shape";
import type { Chem, Look, Opening, Project, Rotation, RuleId, ShapeKind, Surface, TileSettings, WallId, WallSettings }
  from "../engine/types";

export type Action =
  | { type: "setShapeKind"; kind: ShapeKind } | { type: "setDim"; key: string; value: number }
  | { type: "setRoomHeight"; value: number } | { type: "rotate" }
  | { type: "setDefaultTileHeight"; value: number } | { type: "resetWallHeight"; wallId: WallId }
  | { type: "setWall"; wallId: WallId; patch: Partial<Omit<WallSettings, "openings" | "customHeight">> }
  | { type: "addOpening"; wallId: WallId; openingType: Opening["type"] }
  | { type: "updateOpening"; wallId: WallId; openingId: string; patch: Partial<Opening> }
  | { type: "removeOpening"; wallId: WallId; openingId: string }
  | { type: "setTiles"; surface: Surface; patch: Partial<Omit<TileSettings, "chem" | "look">> }
  | { type: "setChem"; surface: Surface; patch: Partial<Chem> }
  | { type: "setLook"; surface: Surface; patch: Partial<Look> }
  | { type: "setRule"; surface: Surface; id: RuleId; on: boolean }
  | { type: "moveRule"; surface: Surface; id: RuleId; dir: -1 | 1 }
  | { type: "setEntryDoor"; id: string | null }
  | { type: "setWallColor"; color: string } | { type: "setCurrency"; currency: CurrencyCode } | { type: "replace"; project: Project } | { type: "reset" };

const tilesKey = (s: Surface) => (s === "wall" ? "wallTiles" : "floorTiles") as "wallTiles" | "floorTiles";

function withWall(p: Project, id: WallId, f: (w: WallSettings) => WallSettings): Project {
  const w = p.walls[id];
  return w ? { ...p, walls: { ...p.walls, [id]: f(w) } } : p;
}

export function reducer(p: Project, a: Action): Project {
  switch (a.type) {
    case "setShapeKind":
      return { ...p, shape: { ...p.shape, kind: a.kind, dims: { ...DEFAULT_DIMS[a.kind] }, rotation: 0 },
        walls: defaultWalls(a.kind, p.defaultTileHeight), entryDoorId: null };
    case "setDim":
      return { ...p, shape: { ...p.shape, dims: { ...p.shape.dims, [a.key]: a.value } } };
    case "setRoomHeight":
      return { ...p, shape: { ...p.shape, roomHeight: a.value } };
    case "rotate":
      return { ...p, shape: { ...p.shape, rotation: ((p.shape.rotation + 90) % 360) as Rotation } };
    case "setDefaultTileHeight":
      return { ...p, defaultTileHeight: a.value, walls: Object.fromEntries(Object.entries(p.walls).map(
        ([id, w]) => [id, w.customHeight ? w : { ...w, tileHeight: a.value }])) };
    case "resetWallHeight":
      return withWall(p, a.wallId, w => ({ ...w, customHeight: false, tileHeight: p.defaultTileHeight }));
    case "setWall":
      return withWall(p, a.wallId, w => ({ ...w, ...a.patch,
        customHeight: a.patch.tileHeight === undefined ? w.customHeight : a.patch.tileHeight !== p.defaultTileHeight }));
    case "addOpening":
      return withWall(p, a.wallId, w => ({ ...w,
        openings: [...w.openings, newOpening(a.openingType, neighbours(p.shape, a.wallId)[0])] }));
    case "updateOpening":
      return withWall(p, a.wallId, w => ({ ...w, openings: w.openings.map(o => {
        if (o.id !== a.openingId) return o;
        const n = { ...o, ...a.patch };
        return n.type === "door" ? { ...n, sill: 0 } : n;
      }) }));
    case "removeOpening":
      return { ...withWall(p, a.wallId, w => ({ ...w, openings: w.openings.filter(o => o.id !== a.openingId) })),
        entryDoorId: p.entryDoorId === a.openingId ? null : p.entryDoorId };
    case "setTiles": {
      const k = tilesKey(a.surface);
      const patch = a.patch.pattern && a.patch.pattern !== p[k].pattern
        ? { ...a.patch, wastePct: WASTE_BY_PATTERN[a.patch.pattern] } : a.patch;
      return { ...p, [k]: { ...p[k], ...patch } };
    }
    case "setChem": {
      const k = tilesKey(a.surface);
      return { ...p, [k]: { ...p[k], chem: { ...p[k].chem, ...a.patch } } };
    }
    case "setLook": {
      const k = tilesKey(a.surface);
      return { ...p, [k]: { ...p[k], look: { ...p[k].look, ...a.patch } } };
    }
    case "setRule":
      return { ...p, layoutRules: { ...p.layoutRules, [a.surface]: p.layoutRules[a.surface].map(
        x => (x.id === a.id ? { ...x, on: a.on } : x)) } };
    case "moveRule": {
      const list = [...p.layoutRules[a.surface]];
      const i = list.findIndex(x => x.id === a.id), j = i + a.dir;
      if (i < 0 || j < 0 || j >= list.length) return p;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...p, layoutRules: { ...p.layoutRules, [a.surface]: list } };
    }
    case "setEntryDoor":
      return { ...p, entryDoorId: a.id };
    case "setWallColor":
      return { ...p, wallColor: a.color };
    case "setCurrency":
      return { ...p, currency: a.currency };
    case "replace":
      return a.project;
    case "reset":
      return defaultProject(p.currency);
  }
}
