import { isCurrency } from "../config/currencies";
import { DEFAULT_DIMS, offRules, RULES_BY_SURFACE } from "../engine/defaults";
import { wallIds } from "../engine/shape";
import type { Project, RuleState, Surface } from "../engine/types";

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const pos = (x: unknown): x is number => num(x) && x > 0;
const nonNeg = (x: unknown): x is number => num(x) && x >= 0;
const str = (x: unknown): x is string => typeof x === "string";
/** Only an embedded picture: any other string (for example an http URL) would make the app fetch over the network. */
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const optPrice = (x: unknown) => x === null || nonNeg(x);

function validChem(c: unknown): boolean {
  return isObj(c) && typeof c.on === "boolean" && nonNeg(c.thickness) && nonNeg(c.gluePerM2)
    && pos(c.bagKg) && pos(c.packKg) && optPrice(c.bagPrice) && optPrice(c.packPrice);
}

function validTiles(t: unknown): boolean {
  if (!isObj(t) || !isObj(t.look)) return false;
  return pos(t.a) && pos(t.b) && nonNeg(t.grout) && ["straight", "diamond", "herringbone"].includes(t.pattern as string)
    && (t.start === "center" || t.start === "corner") && (t.rotation === 0 || t.rotation === 90)
    && nonNeg(t.wastePct) && nonNeg(t.breakagePct) && (t.cutMargin === undefined || nonNeg(t.cutMargin)) && (t.startV === undefined || t.startV === "floor" || t.startV === "top") && optPrice(t.pricePerM2)
    && (t.perPack === null || pos(t.perPack)) && validChem(t.chem)
    && str(t.look.tileColor) && str(t.look.groutColor) && (t.look.photo === null || (str(t.look.photo) && PHOTO_RE.test(t.look.photo)));
}

function validOpening(o: unknown): boolean {
  return isObj(o) && str(o.id) && (o.type === "door" || o.type === "window" || o.type === "zone") && pos(o.width) && pos(o.height)
    && str(o.fromWall) && num(o.offset) && nonNeg(o.sill) && nonNeg(o.revealDepth) && typeof o.tiledReveal === "boolean"
    && (o.type !== "zone" || typeof o.tiled === "boolean");
}

/** Cleans one rule list: null when malformed, else known ids only, no duplicates, missing ones appended off. */
function normaliseRules(list: unknown, surface: Surface): RuleState[] | null {
  if (!Array.isArray(list)) return null;
  const allowed = RULES_BY_SURFACE[surface];
  const out: RuleState[] = [];
  for (const r of list) {
    if (!isObj(r) || !str(r.id) || typeof r.on !== "boolean") return null;
    const id = allowed.find(a => a === r.id);
    if (id && !out.some(o => o.id === id)) out.push({ id, on: r.on });
  }
  for (const id of allowed) if (!out.some(o => o.id === id)) out.push({ id, on: false });
  return out;
}

/** Structural check of a persisted project. Returns it typed, or null when it cannot be trusted. */
export function parseProject(x: unknown): Project | null {
  if (!isObj(x) || x.version !== 1 || !pos(x.defaultTileHeight) || !str(x.wallColor)) return null;
  const s = x.shape;
  if (!isObj(s) || !["rect", "L", "T"].includes(s.kind as string) || ![0, 90, 180, 270].includes(s.rotation as number)
    || !pos(s.roomHeight) || !isObj(s.dims)
    || !Object.keys(DEFAULT_DIMS[s.kind as "rect" | "L" | "T"]).every(k => pos((s.dims as Obj)[k]))) return null;
  const ids = wallIds(s.kind as "rect" | "L" | "T");
  const w = x.walls;
  if (!isObj(w)) return null;
  const keys = Object.keys(w);
  if (keys.length !== ids.length || !ids.every(id => keys.includes(id))) return null;
  for (const id of ids) {
    const ws = w[id];
    if (!isObj(ws) || typeof ws.tiled !== "boolean" || typeof ws.customHeight !== "boolean" || !pos(ws.tileHeight)
      || !Array.isArray(ws.openings) || !ws.openings.every(validOpening)) return null;
  }
  if (!validTiles(x.wallTiles) || !validTiles(x.floorTiles)) return null;
  if (x.entryDoorId !== undefined && x.entryDoorId !== null && !str(x.entryDoorId)) return null;
  let layoutRules = offRules();
  if (x.layoutRules !== undefined) {
    if (!isObj(x.layoutRules)) return null;
    const floor = normaliseRules(x.layoutRules.floor, "floor");
    const wall = normaliseRules(x.layoutRules.wall, "wall");
    if (!floor || !wall) return null;
    layoutRules = { floor, wall };
  }
  const project = x as unknown as Project;
  const withMargin = (t: Project["wallTiles"]) => ({ ...t, cutMargin: t.cutMargin ?? 1 });
  return { ...project, currency: isCurrency(x.currency) ? x.currency : "PLN", wallTiles: withMargin(project.wallTiles), floorTiles: withMargin(project.floorTiles), layoutRules, entryDoorId: (x.entryDoorId as string | null | undefined) ?? null };
}
