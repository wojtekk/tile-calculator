import * as THREE from "three";
import { intersect, rect, subtract } from "../../engine/geom";
import { tileDims } from "../../engine/layout";
import { isCutting, openingX } from "../../engine/openings";
import type { Layout, SurfaceLayout } from "../../engine/results";
import { bboxOf, neighbours, outline, wallSegments } from "../../engine/shape";
import type { MultiPoly, Opening, Poly, Project, Pt, Segment, TileSettings, WallId } from "../../engine/types";
import { tileFlip, tileUv } from "../photo";
import { isFrontWall } from "./front";

type V3 = [number, number, number];

const INK = "#22272B", PENCIL = "#69737A", COBALT = "#1E3A9E", FLOOR_BARE = "#F4F6F6";
const DOOR_BEYOND = "#9AA3A8", WINDOW_BEYOND = "#BFD0E6";
const LAYER = 0.05; // grout and tiles sit this far in front of the surface below (cm)
const RIBBON = 2;   // width of the selected-wall outline (cm)

const add = (p: V3, v: V3, k = 1): V3 => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];

/** Photo coordinates of a plan point (see `tileUv`). */
type UvOf = (p: Pt) => Pt;

/** Accumulates triangles (optionally with per-vertex colours or photo coordinates) into one BufferGeometry. */
class Mesher {
  private pos: number[] = [];
  private col: number[] | null;
  private uv: number[] | null;
  constructor(colored = false, textured = false) { this.col = colored ? [] : null; this.uv = textured ? [] : null; }

  tri(a: V3, b: V3, c: V3, color?: THREE.Color, uv?: [Pt, Pt, Pt]) {
    this.pos.push(...a, ...b, ...c);
    if (this.col && color) for (let i = 0; i < 3; i++) this.col.push(color.r, color.g, color.b);
    if (this.uv) { if (uv) this.uv.push(...uv[0], ...uv[1], ...uv[2]); else this.uv.push(0, 0, 0, 0, 0, 0); }
  }
  quad(a: V3, b: V3, c: V3, d: V3, color?: THREE.Color) { this.tri(a, b, c, color); this.tri(a, c, d, color); }

  /** Polygon with holes; `map` lifts a 2D point into 3D. Rect pieces take the fast path, the rest is ear-clipped. */
  poly(poly: Poly, map: (p: Pt) => V3, color?: THREE.Color, uvOf?: UvOf) {
    const rings = poly.map(r => {
      const last = r[r.length - 1];
      return r.length > 1 && last[0] === r[0][0] && last[1] === r[0][1] ? r.slice(0, -1) : r;
    });
    const [outer] = rings;
    if (!outer || outer.length < 3) return;
    if (rings.length === 1 && outer.length <= 4) {
      const v = outer.map(map), t = uvOf && outer.map(uvOf);
      this.tri(v[0], v[1], v[2], color, t && [t[0], t[1], t[2]]);
      if (v.length === 4) this.tri(v[0], v[2], v[3], color, t && [t[0], t[2], t[3]]);
      return;
    }
    const vec = (r: Pt[]) => r.map(([x, y]) => new THREE.Vector2(x, y));
    const faces = THREE.ShapeUtils.triangulateShape(vec(outer), rings.slice(1).map(vec));
    const verts = rings.flat();
    for (const f of faces) {
      this.tri(map(verts[f[0]]), map(verts[f[1]]), map(verts[f[2]]), color,
        uvOf && [uvOf(verts[f[0]]), uvOf(verts[f[1]]), uvOf(verts[f[2]])]);
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    if (this.col) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.col), 3));
    if (this.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    return g;
  }
  get empty() { return this.pos.length === 0; }
}

interface Shaded { mat: THREE.MeshBasicMaterial; base: THREE.Color }
interface WallNode { id: WallId; seg: Segment; tiled: THREE.Group; front: THREE.Group; ribbons: THREE.Object3D[]; shaded: Shaded[] }
export interface RoomData {
  nodes: WallNode[]; center: Pt; height: number; w: number; d: number;
}

/** Brightness of a wall for a camera azimuth (same rule as the mockup). */
const wallShade = (seg: Segment, az: number) => (255 - 14 * Math.abs(seg.out[0] * Math.cos(az) - seg.out[1] * Math.sin(az))) / 255;

function label(text: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = PENCIL; ctx.font = "600 44px Archivo, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, 32, 34);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.renderOrder = 20;
  return s;
}

function line(points: V3[], mat: THREE.LineBasicMaterial): THREE.Line {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p))), mat);
  if (mat instanceof THREE.LineDashedMaterial) l.computeLineDistances();
  return l;
}

/** Cells [a, b] of a tile grid (tile `size`, repeating every `pitch` from `origin`) cut to [s0, s1]. */
function cells(s0: number, s1: number, size: number, pitch: number, origin: number): Pt[] {
  const out: Pt[] = [];
  for (let s = origin + Math.floor((s0 - origin) / pitch) * pitch; s < s1 - 1e-6; s += pitch) {
    const a = Math.max(s, s0), b = Math.min(s + size, s1);
    if (b - a > 1e-3) out.push([a, b]);
  }
  return out;
}

interface Ctx { p: Project; layout: Layout; shaded: Shaded[]; H: number; onTexture?: () => void }

function flatMesh(ctx: Ctx, m: Mesher, color: string, order = 0): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  ctx.shaded.push({ mat, base: new THREE.Color(color) });
  const mesh = new THREE.Mesh(m.geometry(), mat);
  mesh.renderOrder = order;
  return mesh;
}

/** Decoded photo shared by the rebuilds that use the same data URL, so a rebuild does not decode it again. */
let decoded: { src: string; img: HTMLImageElement } | null = null;

/** Texture of a tile photo. It is disposed with the room; `onLoad` runs when a photo that was still decoding is ready. */
function photoTexture(src: string, onLoad?: () => void): THREE.Texture {
  if (decoded?.src !== src) decoded = { src, img: Object.assign(new Image(), { src }) };
  const { img } = decoded;
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (img.complete && img.naturalWidth > 0) tex.needsUpdate = true;
  else img.addEventListener("load", () => { tex.needsUpdate = true; onLoad?.(); }, { once: true });
  return tex;
}

/** A recess (wnęka) of a tiled zone: wall-plane rectangle whose tiled back sits `depth` behind the wall. */
interface Recess { box: Poly; depth: number }

/** Splits a region into the part on the wall plane and the parts inside each recess (with its depth). */
function splitByRecesses(region: MultiPoly, recesses: Recess[]): { front: MultiPoly; back: { poly: Poly; depth: number }[] } {
  let front = region;
  const back: { poly: Poly; depth: number }[] = [];
  for (const r of recesses) {
    for (const poly of intersect(front, r.box)) back.push({ poly, depth: r.depth });
    front = subtract(front, [r.box]);
  }
  return { front, back };
}

/**
 * Tile pieces of a surface as one mesh. With a photo every piece gets UVs from its position inside its own tile
 * (turned with the tile for karo and jodełka, and by `tileFlip`), so a cut piece shows the matching part of the photo.
 */
function tileMesh(ctx: Ctx, sl: SurfaceLayout, t: TileSettings, lift: (p: Pt) => V3,
  recesses: Recess[] = [], liftBack: (depth: number) => (p: Pt) => V3 = () => lift): THREE.Mesh {
  const photo = t.look.photo;
  const m = new Mesher(false, photo !== null);
  const { w } = tileDims(t);
  for (const piece of sl.pieces) {
    const ring = sl.tiles[piece.tile]?.[0];
    const uvOf = photo && ring ? tileUv(ring, w, tileFlip(piece.tile)) : undefined;
    if (recesses.length === 0) { m.poly(piece.poly, lift, undefined, uvOf); continue; }
    const { front, back } = splitByRecesses([piece.poly], recesses);
    for (const poly of front) m.poly(poly, lift, undefined, uvOf);
    for (const b of back) m.poly(b.poly, liftBack(b.depth), undefined, uvOf);
  }
  if (!photo) return flatMesh(ctx, m, t.look.tileColor);
  const mat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", map: photoTexture(photo, ctx.onTexture), side: THREE.DoubleSide });
  ctx.shaded.push({ mat, base: new THREE.Color("#FFFFFF") });
  return new THREE.Mesh(m.geometry(), mat);
}

/**
 * Reveal (ościeże) of one opening, drawn behind the wall plane: what is seen beyond, then each face as bare wall
 * with tiles on top. Tile rows/columns continue the wall grid, across the depth each tile is one cut strip, and
 * tiles stop at the wall's tile height.
 */
function addReveal(m: Mesher, o: Opening, x0: number, p: Project, seg: Segment, tH: number, tiled: boolean,
  frame: { at(u: number, z: number): V3; out: V3; dir: V3 }, H: number, uOrigin: number, vOrigin: number) {
  const { at, out, dir } = frame;
  const x1 = x0 + o.width, z0 = o.sill, z1 = Math.min(o.sill + o.height, H), d = o.revealDepth;
  const pane = Math.max(d, 0.3);
  const tiledZone = o.type === "zone" && o.tiled !== false;
  // the back of a tiled recess is tiled too, so what is seen beyond is grout
  const beyond = new THREE.Color(tiledZone ? p.wallTiles.look.groutColor : o.type === "door" ? DOOR_BEYOND : WINDOW_BEYOND);
  const deep = (u: number, z: number) => add(at(u, z), out, pane);
  m.quad(deep(x0, z0), deep(x1, z0), deep(x1, z1), deep(x0, z1), beyond);
  if (d <= 0) return;

  const t = p.wallTiles, { w: tw, h: th, g } = tileDims(t);
  const withTiles = tiled && (tiledZone || o.tiledReveal);
  const bare = new THREE.Color(p.wallColor), grout = new THREE.Color(t.look.groutColor), tile = new THREE.Color(t.look.tileColor);
  const jamb = (u: number) => (s: number, k: number): V3 => add(at(u, s), out, k);
  const flat = (z: number) => (s: number, k: number): V3 => add(at(s, z), out, k);
  const up: V3 = [0, 1, 0], down: V3 = [0, -1, 0];
  const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];
  const topFace = o.type === "zone" && z1 >= H ? [] : [
    { f: flat(z1), n: down, s0: x0, s1: x1, size: tw, origin: uOrigin, to: z1 <= tH ? x1 : x0, shade: 0.8 }];
  const faces = [
    { f: jamb(x0), n: dir, s0: z0, s1: z1, size: th, origin: vOrigin, to: Math.min(z1, tH), shade: 0.93 },
    { f: jamb(x1), n: neg(dir), s0: z0, s1: z1, size: th, origin: vOrigin, to: Math.min(z1, tH), shade: 0.86 },
    ...topFace,
    ...(o.type === "window" || (o.type === "zone" && z0 > 0) ? [{ f: flat(z0), n: up, s0: x0, s1: x1, size: tw, origin: uOrigin, to: z0 < tH ? x1 : x0, shade: 1 }] : []),
  ];
  for (const fc of faces) {
    const strip = (a: number, b: number, k0: number, k1: number, lift: number, c: THREE.Color) => {
      const at3 = (s: number, k: number) => add(fc.f(s, k), fc.n, lift);
      m.quad(at3(a, k0), at3(b, k0), at3(b, k1), at3(a, k1), c.clone().multiplyScalar(fc.shade));
    };
    strip(fc.s0, fc.s1, 0, d, 0, bare);
    if (!withTiles || fc.to <= fc.s0) continue;
    strip(fc.s0, fc.to, 0, d, LAYER, grout);
    const inset = d > g ? g / 2 : 0;
    for (const [a, b] of cells(fc.s0, fc.to, fc.size, fc.size + g, fc.origin)) strip(a, b, inset, d - inset, LAYER * 2, tile);
  }
}

function wallNode(ctx: Ctx, seg: Segment, wl: SurfaceLayout | undefined): WallNode {
  const { p, H } = ctx;
  const ws = p.walls[seg.id];
  const len = seg.length;
  const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1], raw = Math.hypot(dx, dy);
  const dir: V3 = [dx / raw, 0, dy / raw], out: V3 = [seg.out[0], 0, seg.out[1]], inward = out.map(v => -v) as V3;
  const at = (u: number, z: number): V3 => [seg.a[0] + dir[0] * u, z, seg.a[1] + dir[2] * u];
  const lift = (k: number) => ([u, z]: Pt): V3 => add(at(u, z), inward, k);
  const [left] = neighbours(p.shape, seg.id);
  const holes = ws.openings.map(o => ({ o, x: openingX(o, len, left) })).filter(h => h.o.width > 0 && h.o.height > 0);
  const tiledHere = wl !== undefined;           // some tiles on this wall: the wall switch or a tiled zone
  const revealsTiled = ws.tiled && tiledHere;   // reveals of doors, windows and untiled zones follow the wall switch
  const cutting = holes.filter(h => isCutting(h.o));
  // tiled zones with a depth are recesses; the report holds them clipped to the wall and the room height
  const clipped = new Map((ctx.layout.report.walls.find(w => w.id === seg.id)?.zones ?? []).map(z => [z.openingId, z]));
  const recessed = wl ? ws.openings.flatMap(o => {
    const z = clipped.get(o.id);
    return z && o.revealDepth > 0 ? [{ o, z, box: rect(z.x, z.sill, z.width, z.height) }] : [];
  }) : [];
  const recesses: Recess[] = recessed.map(r => ({ box: r.box, depth: r.o.revealDepth }));
  const liftBack = (d: number) => lift(LAYER - d);
  const node: WallNode = { id: seg.id, seg, tiled: new THREE.Group(), front: new THREE.Group(), ribbons: [], shaded: ctx.shaded };

  // back wall: bare wall with the openings cut out, grout and tiles in front, reveals behind
  const paint = new Mesher();
  const paintHoles = [...cutting.map(h => rect(h.x, h.o.sill, h.o.width, Math.min(h.o.height, H - h.o.sill))), ...recessed.map(r => r.box)];
  for (const poly of subtract(rect(0, 0, len, H), paintHoles))
    paint.poly(poly, lift(0));
  node.tiled.add(flatMesh(ctx, paint, p.wallColor));
  if (wl && tiledHere) {
    const groutM = new Mesher();
    const { front, back } = splitByRecesses(wl.region, recesses);
    for (const poly of front) groutM.poly(poly, lift(LAYER));
    for (const b of back) groutM.poly(b.poly, liftBack(b.depth));
    node.tiled.add(flatMesh(ctx, groutM, p.wallTiles.look.groutColor),
      tileMesh(ctx, wl, p.wallTiles, lift(LAYER * 2), recesses, d => lift(LAYER * 2 - d)));
  }
  const reveal = new Mesher(true);
  const frame = { at, out, dir };
  const uOrigin = wl?.origin?.[0] ?? 0, vOrigin = wl?.origin?.[1] ?? 0;
  for (const h of cutting) addReveal(reveal, h.o, h.x, p, seg, ws.tileHeight, revealsTiled, frame, H, uOrigin, vOrigin);
  for (const r of recessed) {
    addReveal(reveal, { ...r.o, width: r.z.width, height: r.z.height, sill: r.z.sill }, r.z.x, p, seg, H, true, frame, H, uOrigin, vOrigin);
  }
  if (!reveal.empty) {
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    ctx.shaded.push({ mat, base: new THREE.Color("#FFFFFF") });
    node.tiled.add(new THREE.Mesh(reveal.geometry(), mat));
  }
  const rim = (k: number): V3[] => [at(0, 0), at(len, 0), at(len, H), at(0, H), at(0, 0)].map(q => add(q, inward, k));
  node.tiled.add(line(rim(0.3), new THREE.LineBasicMaterial({ color: INK })));

  // front wall: dashed outline only, so the interior stays visible
  const dashed = (opacity: number) => new THREE.LineDashedMaterial({ color: INK, dashSize: 8, gapSize: 6, transparent: true, opacity, depthTest: false });
  const solid = (opacity: number) => new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity, depthTest: false });
  const outlines: THREE.Line[] = [line(rim(0), dashed(0.45))];
  if (ws.tiled) outlines.push(line([at(0, ws.tileHeight), at(len, ws.tileHeight)], solid(0.35)));
  const boxes = [...cutting.map(h => ({ x: h.x, w: h.o.width, z0: h.o.sill, z1: Math.min(h.o.sill + h.o.height, H) })),
    ...recessed.map(r => ({ x: r.z.x, w: r.z.width, z0: r.z.sill, z1: r.z.sill + r.z.height }))];
  for (const b of boxes) {
    outlines.push(line([at(b.x, b.z0), at(b.x + b.w, b.z0), at(b.x + b.w, b.z1), at(b.x, b.z1), at(b.x, b.z0)], solid(0.45)));
  }
  for (const l of outlines) { l.renderOrder = 10; node.front.add(l); }

  // selection: cobalt frame on the wall plane (visible only for the selected wall)
  const frameM = new Mesher();
  const bars: [number, number, number, number][] = [[0, 0, len, RIBBON], [0, H - RIBBON, len, RIBBON], [0, 0, RIBBON, H], [len - RIBBON, 0, RIBBON, H]];
  for (const [u, z, w, h] of bars) frameM.quad(at(u, z), at(u + w, z), at(u + w, z + h), at(u, z + h));
  for (const [parent, order] of [[node.tiled, 0], [node.front, 11]] as const) {
    const mat = new THREE.MeshBasicMaterial({ color: COBALT, side: THREE.DoubleSide, depthTest: order === 0, depthWrite: order === 0 });
    const ribbon = new THREE.Mesh(frameM.geometry(), mat);
    ribbon.position.set(inward[0] * 0.4, 0, inward[2] * 0.4);
    ribbon.renderOrder = order;
    node.ribbons.push(ribbon);
    parent.add(ribbon);
  }

  const mid = (z: number, k: number) => add(at(len / 2, z), out, k);
  const tag = label(seg.id), tag2 = label(seg.id);
  const size = Math.max(25, H / 10);
  for (const [s, parent, pos] of [[tag, node.tiled, mid(H + size * 0.7, 0)], [tag2, node.front, mid(-size * 0.2, size)]] as const) {
    s.scale.set(size, size, 1);
    s.position.set(...pos);
    parent.add(s);
  }
  return node;
}

function floorMeshes(ctx: Ctx, group: THREE.Group, ring: Pt[], boxH: number, fl: SurfaceLayout | null) {
  const { p } = ctx;
  const flat = ([x, y]: Pt): V3 => [x, 0, y];
  const m = (k: number) => ([x, y]: Pt): V3 => [x, k, boxH - y]; // layout y is up, plan y is down
  if (!fl) {
    const bare = new Mesher();
    bare.poly([ring], flat);
    group.add(flatMesh(ctx, bare, FLOOR_BARE));
  } else {
    const groutM = new Mesher();
    for (const poly of fl.region) groutM.poly(poly, m(0));
    group.add(flatMesh(ctx, groutM, p.floorTiles.look.groutColor), tileMesh(ctx, fl, p.floorTiles, m(LAYER)));
  }
  group.add(line([...ring, ring[0]].map(([x, y]): V3 => [x, 0.2, y]), new THREE.LineBasicMaterial({ color: INK })));
}

/** Show tiled walls at the back and outlines at the front; apply selection and per-wall brightness. */
export function updateRoom(room: THREE.Group, selected: WallId | null, azimuth: number) {
  const data = room.userData.room as RoomData;
  for (const n of data.nodes) {
    const front = isFrontWall(n.seg, azimuth, data.center);
    n.tiled.visible = !front;
    n.front.visible = front;
    const k = wallShade(n.seg, azimuth);
    for (const s of n.shaded) s.mat.color.copy(s.base).multiplyScalar(k);
    for (const r of n.ribbons) r.visible = n.id === selected;
  }
}

/** Release every geometry, material and texture under the group. */
export function disposeRoom(root: THREE.Object3D) {
  root.traverse(o => {
    const any = o as THREE.Mesh;
    any.geometry?.dispose();
    for (const mat of ([] as THREE.Material[]).concat(any.material ?? [])) {
      (mat as THREE.SpriteMaterial).map?.dispose();
      mat.dispose();
    }
  });
}

/**
 * Whole room as one group. The heavy part (merged tile geometry per surface) depends only on `p` and `layout`;
 * `updateRoom` then switches front/back walls and selection per frame without rebuilding anything.
 */
export function buildRoom(p: Project, layout: Layout, selected: WallId | null, azimuth: number, onTexture?: () => void): THREE.Group {
  const ring = outline(p.shape), box = bboxOf(ring);
  const group = new THREE.Group();
  const ctx: Ctx = { p, layout, shaded: [], H: p.shape.roomHeight, onTexture };
  floorMeshes({ ...ctx, shaded: [] }, group, ring, box.h, layout.floor);
  const nodes: WallNode[] = [];
  for (const seg of wallSegments(p.shape)) {
    const wallCtx = { ...ctx, shaded: [] as Shaded[] };
    const node = wallNode(wallCtx, seg, layout.walls[seg.id]);
    group.add(node.tiled, node.front);
    nodes.push(node);
  }
  group.userData = { room: { nodes, center: [box.w / 2, box.h / 2], height: ctx.H, w: box.w, d: box.h } };
  updateRoom(group, selected, azimuth);
  return group;
}
