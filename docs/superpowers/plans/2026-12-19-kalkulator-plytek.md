# Tile calculator with visualisation: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local browser app that counts tiles (m², pieces, packs, adhesive, grout, cost) separately for the walls and the floor of a rectangular, L-shaped or T-shaped room. It shows wall and floor views and a 3D view.

**Architecture:**
- A pure calculation engine in `src/engine/` (TypeScript, no React or Three) holds the shape geometry, surfaces, tile layouts, piece counting, reveals, adhesive and grout, and costs. It is covered by Vitest tests.
- The project state is held by a reducer in `src/state/`, with saving to `localStorage` and JSON export/import.
- The interface (`src/ui/`) and visualisations (`src/viz/`: SVG views, Three.js scene) only call the engine. The views, 3D and the piece count use the same polygons from `computeLayout`.

**Tech Stack:** Vite, TypeScript (strict), React 19, Three.js (without `@react-three/fiber`), `polygon-clipping`, Vitest, `vite-plugin-singlefile`.

**Spec:** `docs/superpowers/specs/2026-12-19-kalkulator-plytek-design.md`. Reference for look and texts: `docs/mockups/index.html`.

## Global Constraints

- **Language:** the interface is in Polish. Identifiers in code are in English. Copy user-visible texts verbatim from the mockup (`docs/mockups/index.html`) or from this plan.
- **Units:**
  - dimensions in **cm**, to 0.1 cm (`round1`);
  - grout in **mm**, and in calculations `g = grout / 10` cm;
  - results in m² with two decimal places (`pl-PL` format: `19,89`);
  - amounts in zloty without grosz.
- **Number fields** accept a decimal comma (`59,8`).
- **Directions and coordinate systems:**
  - Walls are named with the letters `A`, `B`, `C`… clockwise from the top left corner of the shape at 0°. Rotation does not change the letters or the wall settings.
  - Floor plan: x to the right, y downwards.
  - Wall: x from the left end (looking from the inside; this is point `a` of the segment), y upwards from the floor.
  - Tiling regions: always y upwards, origin at the bottom left corner of the bounding rectangle.
- **Default values** (spec 5.1, 6, 7.3, 7.6):
  - tile 59.8 × 59.8;
  - grout 2 mm on the walls and 3 mm on the floor;
  - straight layout, start "from the centre", rotation 0°;
  - allowance 10/15/20 % (straight/diamond/herringbone), breakage 5 %;
  - price 120 PLN/m²;
  - thickness 7 mm, adhesive 5 / 6.5 kg/m², a 25 kg bag for 70 PLN, grout 2 kg for 35 PLN;
  - colours: wall tile `#DDDDDD`, floor tile `#BAB5B4`, both grouts `#CDD2D1`, wall `#FFFFFF`.
- **Offline, no server:** `npm run build` produces a single file `dist/index.html` (singlefile) that opens with a double-click via `file://`.
- **The engine** (`src/engine/**`) does not import `react`, `react-dom` or `three`.
- **Pessimistic:** we never round pieces down. Every piece with an area above 1 cm² is one tile.
- **Commits:** after each task, by path: `git add -- <files> && git commit -m "<msg>" -- <files>`. The message ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **The comma and intermediate states in fields.** Typing "59,8" or a momentarily empty field must not crash the app or reset the settings. The field holds text, and only a valid number reaches the state. A transient room height of "2" while typing "269" must not clip the tile height. Tests are in Task 1 (`parseNumber`) and Task 9 (`setRoomHeight`).
2. **An opening exactly on the boundary.** A door up to the tile height, a window at the end of a wall or openings that touch are valid. No fictitious pieces ≤ 1 cm² appear, and the lintel enters the reveals when `top == tile height`. Tests are in Tasks 3, 4 and 5.
3. **Exceeded `localStorage` limit** (a large photo): a message appears, the app keeps working and the in-memory state stays. The test is in Task 9.
4. **Herringbone, then a square tile:** the engine reports the issue "Herringbone needs a rectangular tile." and does not calculate the result for that surface, and the UI disables the option. Tests are in Tasks 3 and 8.
5. **A 2 × 2 cm mosaic** on the default project: `computeLayout` and `computeResults` finish in < 1.5 s (a fast path for whole tiles without clipping). The test is in Task 8.

---

## File structure

```
package.json, tsconfig.json, vite.config.ts, index.html, .claude/launch.json ("app" configuration)
src/main.tsx, src/App.tsx, src/styles.css
src/engine/
  types.ts        project types (Task 2)
  format.ts       parseNumber, round1, m2, zl, plN (Task 1)
  defaults.ts     defaultProject, defaultTiles, defaultWalls, WASTE_BY_PATTERN (Task 2)
  shape.ts        wallIds, inputDims, outline, wallSegments, neighbours, floorArea, bboxOf (Task 2)
  openings.ts     openingX, newOpening (Task 3)
  validate.ts     validate → Issue[] (Task 3)
  areas.ts        surfaceReport, listRows (Task 4)
  geom.ts         rect, area, intersect, subtract, bbox (Task 5)
  regions.ts      wallRegion, floorRegion (Task 5)
  layout/index.ts layoutTiles, tileDims (Task 5)
  layout/straight.ts, layout/start.ts (Task 5)
  layout/diamond.ts, layout/herringbone.ts (Task 6)
  count.ts        countPieces, narrowPieces (Task 5)
  reveals.ts      revealTiles (Task 7)
  areaMethod.ts, heightHint.ts, chem.ts, cost.ts, results.ts (Task 8)
src/state/  reducer.ts, storage.ts, schema.ts (Task 9), useProject.ts (Task 10)
src/ui/     Header, RoomStep, ShapeSchema, WallsStep, WallPicker, OpeningCard, NumberField, icons (Task 10)
            TilesStep, LookFields, ResultCards, ListView, CostView, Stage (Task 11), PhotoCrop (Task 14)
src/viz/    WallElevation.tsx, FloorPlan.tsx (Task 12), Scene3D.tsx, scene/front.ts, scene/build.ts (Task 13), photo.ts (Task 14)
```
Tests sit next to the code (`*.test.ts`).

---

### Task 1: Project skeleton and formatting

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx` (placeholder "Tile Planner"), `src/engine/format.ts`, `src/engine/format.test.ts`
- Modify: `.claude/launch.json` (add the `app` configuration: `npm run dev`, port 5173)

**Interfaces:**
- Produces:
  - `parseNumber(text: string): number | null | typeof NaN`. Returns `null` for empty text, `NaN` for invalid text, and a number otherwise (accepts `,` and `.`, trims spaces).
  - `round1(v: number): number`.
  - `m2(cm2: number): string`, i.e. `"19,89"`.
  - `zl(v: number): string`, i.e. `"10 516 zł"`: `toLocaleString("pl-PL", {maximumFractionDigits: 0})` and the suffix `" zł"`.
  - `plN(n: number, one: string, few: string, many: string): string`, just the word form (the algorithm as `plN` in the mockup).

- [ ] **Step 1: Initialise the project**
  - `npm init -y`.
  - Dependencies: `npm i react react-dom three polygon-clipping`.
  - Tools: `npm i -D vite @vitejs/plugin-react typescript vitest @types/react @types/react-dom @types/three vite-plugin-singlefile`.
  - Scripts: `dev: vite`, `build: tsc --noEmit && vite build`, `test: vitest run`.
  - `vite.config.ts`: `base: './'`, `plugins: [react(), viteSingleFile()]`.
  - `tsconfig`: `strict`, `jsx: react-jsx`, `moduleResolution: bundler`.

- [ ] **Step 2: Write the test** `src/engine/format.test.ts`

```ts
expect(parseNumber("59,8")).toBe(59.8);
expect(parseNumber(" 232 ")).toBe(232);
expect(parseNumber("")).toBeNull();
expect(parseNumber("2,5,1")).toBeNaN();
expect(round1(179.80000001)).toBe(179.8);
expect(m2(198929)).toBe("19,89");
expect(zl(10516).replace(/\s/g, " ")).toBe("10 516 zł");
expect(["1","22","7","12"].map(n => plN(+n, "paczka", "paczki", "paczek"))).toEqual(["paczka","paczki","paczek","paczek"]);
```

- [ ] **Step 3:** `npx vitest run src/engine/format.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 4:** Implement `format.ts`.
- [ ] **Step 5:** Run the tests and the build. Expected:
  - `npx vitest run` gives PASS;
  - `npm run build` creates `dist/index.html` with no references to `/assets` (`grep -c 'src="/' dist/index.html` → 0).
- [ ] **Step 6:** Commit `chore: Vite + React + Vitest skeleton, number formatting`.

---

### Task 2: Types, default values and shape geometry

**Files:**
- Create: `src/engine/types.ts`, `src/engine/defaults.ts`, `src/engine/shape.ts`
- Test: `src/engine/shape.test.ts`

**Interfaces:**
- Produces: `types.ts` exactly as follows:

```ts
export type WallId = string;
export type ShapeKind = "rect" | "L" | "T";
export type Rotation = 0 | 90 | 180 | 270;
export type Pt = [number, number];
export type Ring = Pt[];
export type Poly = Ring[];          // [outline, ...holes] — the polygon-clipping format
export type MultiPoly = Poly[];
export interface Shape { kind: ShapeKind; dims: Record<string, number>; rotation: Rotation; roomHeight: number }
export interface Opening { id: string; type: "door" | "window"; width: number; height: number;
  fromWall: WallId; offset: number; sill: number; revealDepth: number; tiledReveal: boolean }
export interface WallSettings { tiled: boolean; tileHeight: number; openings: Opening[] }
export type Pattern = "straight" | "diamond" | "herringbone";
export type Surface = "wall" | "floor";
export interface Chem { on: boolean; thickness: number; gluePerM2: number; bagKg: number; packKg: number;
  bagPrice: number | null; packPrice: number | null }
export interface Look { tileColor: string; groutColor: string; photo: string | null }
export interface TileSettings { a: number; b: number; grout: number; pattern: Pattern; start: "center" | "corner";
  rotation: 0 | 90; wastePct: number; breakagePct: number; pricePerM2: number | null; perPack: number | null;
  chem: Chem; look: Look }
export interface Project { version: 1; shape: Shape; walls: Record<WallId, WallSettings>;
  wallTiles: TileSettings; floorTiles: TileSettings; wallColor: string }
export interface Segment { id: WallId; a: Pt; b: Pt; length: number; out: Pt }
```
  - `a` is the tile width (horizontal on a wall, along x on the floor), `b` is the height. `rotation: 90` swaps `a` and `b`.
- Produces: `defaults.ts`:
  - `WASTE_BY_PATTERN = {straight: 10, diamond: 15, herringbone: 20}`.
  - `DEFAULT_DIMS = {rect: {A:320,B:260}, L: {A:178,F:283,C:30,D:127}, T: {A:320,B:260,E:120,D:110,G:100}}`.
  - `defaultTiles(s: Surface): TileSettings`. Values from Global Constraints; `perPack: 4` (*my decision: a typical pack of 59.8 × 59.8 = 1.43 m², as in the external calculator*).
  - `defaultWalls(kind: ShapeKind, tileHeight: number): Record<WallId, WallSettings>`: every wall `tiled: true`, no openings.
  - `defaultProject(): Project`, literally per spec 5.1:
    - L shape, `roomHeight` 269, `tileHeight` 232;
    - on `E`: `{type:"door", width:71, height:206, fromWall:"F", offset:0, sill:0, revealDepth:0, tiledReveal:false}`;
    - on `A`: `{type:"window", width:83, height:71, fromWall:"F", offset:58, sill:161, revealDepth:18, tiledReveal:true}`.
- Produces: `shape.ts`:
  - `wallIds(kind): WallId[]` (4/6/8 letters).
  - `inputDims(kind): {id: WallId; label: string}[]` (labels from `DIM_FIELDS` in the mockup).
  - `outline(shape): Ring`: the base polygon as `basePoly()` in the mockup, rotated by `rotation`, shifted to (0,0).
  - `wallSegments(shape): Segment[]`. `length` is computed with `round1`; `out` is the outward normal `[dy/len, -dx/len]`.
  - `neighbours(shape, id): [left: WallId, right: WallId]` (the previous and the next wall).
  - `floorArea(shape): number` in cm² (the shoelace formula).
  - `bboxOf(ring): {minX, minY, maxX, maxY, w, h}`.

- [ ] **Step 1: Write the tests**

```ts
const len = (s: Shape) => Object.fromEntries(wallSegments(s).map(w => [w.id, w.length]));
const mk = (kind, rotation = 0) => ({ kind, dims: DEFAULT_DIMS[kind], rotation, roomHeight: 269 });
test("rect", () => expect(len(mk("rect"))).toEqual({ A:320, B:260, C:320, D:260 }));
test("L default", () => expect(len(mk("L"))).toEqual({ A:178, B:156, C:30, D:127, E:148, F:283 }));
test("T", () => expect(len(mk("T"))).toEqual({ A:320, B:260, C:100, D:110, E:120, F:110, G:100, H:260 }));
test("areas", () => expect([floorArea(mk("rect")), floorArea(mk("L")), floorArea(mk("T"))]).toEqual([83200, 46564, 96400]));
test("rotation keeps lengths and swaps the outline", () => {
  expect(len(mk("L", 90))).toEqual(len(mk("L")));
  expect(bboxOf(outline(mk("L", 90)))).toMatchObject({ w: 283, h: 178 });
});
test("neighbours", () => expect(neighbours(mk("L"), "A")).toEqual(["F", "B"]));
test("default project", () => {
  const p = defaultProject();
  expect(p.walls.E.openings[0]).toMatchObject({ type: "door", width: 71, height: 206 });
  expect(Object.values(p.walls).every(w => w.tileHeight === 232)).toBe(true);
});
```

- [ ] **Step 2:** `npx vitest run src/engine/shape.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `types.ts`, `defaults.ts` and `shape.ts`.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): room model and shape geometry`.

---

### Task 3: Opening position and validation

**Files:**
- Create: `src/engine/openings.ts`, `src/engine/validate.ts`
- Test: `src/engine/validate.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `wallSegments`, `neighbours`, `wallIds` (Task 2).
- Produces: `openingX(o: Opening, wallLength: number, left: WallId): number`. If `o.fromWall === left`, returns `o.offset`; otherwise `wallLength − width − offset`.
- Produces: `newOpening(type, left: WallId): Opening` (*my decision*):
  - door: 80 × 200, `sill` 0, `tiledReveal: false`;
  - window: 90 × 120, `sill` 90, `tiledReveal: true`;
  - both: `offset` 0, `revealDepth` 0, `fromWall: left`, `id` via `crypto.randomUUID()`.
- Produces: `Issue = {scope: "shape" | "wall" | "tiles"; surface?: Surface; wallId?: WallId; openingId?: string; field?: string; message: string}` and `validate(p: Project): Issue[]`. Messages verbatim:
  - dimension ≤ 0: `"The dimension must be greater than zero."`;
  - L: `C ≥ A` or `D ≥ F` gives `"The notch must be smaller than the outline."`;
  - T: `G + E ≥ A` or `G ≤ 0` gives `"The stem must fit within the beam."`;
  - `tileHeight > roomHeight`: `"The tile height cannot exceed the room height."`;
  - an opening with `x < 0`, `x + width > length`, `sill + height > roomHeight` or a dimension ≤ 0: `"The opening extends beyond the wall."`;
  - overlap (an intersection of rectangles with a positive area; merely touching is valid): `"The openings on this wall overlap."`, on both openings;
  - herringbone with `a === b`: `{scope:"tiles", surface, message: "Herringbone needs a rectangular tile."}`;
  - tile dimension ≤ 0 or grout < 0: `"The dimension must be greater than zero."` with `scope:"tiles"`.

- [ ] **Step 1: Write the tests**
  - Default project: `validate` returns `[]`, the window's `openingX` = 58, the door's `openingX` = 148 − 71 − 0 = 77.
  - An 83-wide window with `offset` 100 on wall A (178) gives the issue "The opening extends beyond the wall." with `wallId:"A"`.
  - Two windows on A: `x` 0–83 and 50–100 give 2 overlap issues.
  - **Review Focus 2:** windows 0–83 and 83–150 (touching) and a window running to the very end of the wall (`x + width === length`) give `[]`.
  - L with `C: 178` gives the notch issue; T with `G: 250` gives the stem issue.
  - **Review Focus 4:** `wallTiles.pattern = "herringbone"` with 59.8 × 59.8 gives the issue `scope:"tiles", surface:"wall"`.
- [ ] **Step 2:** `npx vitest run src/engine/validate.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `openings.ts` and `validate.ts`.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): openings and data validation`.

---

### Task 4: Surfaces to cover and the surface list (spec 7.1, 7.5)

**Files:**
- Create: `src/engine/areas.ts`
- Test: `src/engine/areas.test.ts`

**Interfaces:**
- Consumes: `wallSegments`, `neighbours`, `floorArea`, `bboxOf`, `openingX`.
- Produces:

```ts
export interface RevealStrip { openingId: string; kind: "side" | "top" | "sill"; length: number; depth: number }
export interface OpeningCut { openingId: string; type: "door" | "window"; x: number; sill: number; width: number; height: number; area: number }
export interface WallSurface { id: WallId; length: number; tiled: boolean; tileHeight: number; gross: number;
  cuts: OpeningCut[]; strips: RevealStrip[]; revealArea: number; net: number }
export interface SurfaceReport { walls: WallSurface[]; wallsNet: number; floor: number; floorBox: { w: number; h: number } }
export interface ListRow { kind: "wall" | "sub" | "off" | "sum"; name: string; size: string; area: string }
export function surfaceReport(p: Project): SurfaceReport;
export function listRows(r: SurfaceReport): ListRow[];
```
- Rules from 7.1:
  - `OpeningCut.height` is the part of the opening below `tileHeight`. An opening entirely above gives no cut.
  - Reveal strips appear only with `tiled && tiledReveal && revealDepth > 0`:
    - 2 × `side` with a length = the height of the part below `tileHeight`;
    - `sill` (window only), when `sill < tileHeight`;
    - `top`, when `sill + height ≤ tileHeight`.
  - A wall with `tiled: false` has `net = 0`.
- The `listRows` texts as `surfaceRows()` in the mockup, with the English UI strings:
  - `"Wall A"`, `"178 × 232"`, `"− window"`, `"83 × 71"`, `"+ reveal (window)"`;
  - the strips spelled out as `"2 × 71 × 18 + 83 × 18 + 83 × 18"`;
  - `"net"`, the `off` row `"untiled"`;
  - at the end `"Walls total"`, `"Floor"` with the size `"178 × 283 (outline)"` and `"Total"`.

- [ ] **Step 1: Write the tests**
  - Default project:
    - `wallsNet === 198929`, `floor === 46564`;
    - wall A: `gross 41296`, `cuts[0].area 5893`, `revealArea 5544`, `net 40947`;
    - wall E: `cuts[0].area 14626`, `strips []`.
  - A 300 × 200 wall (`tileHeight`), a 100 × 120 window, `sill` 100, reveal 15: `cuts[0].height 100`, `strips` = 2 × side 100, sill 100, no top, `revealArea 4500`.
  - **Review Focus 2:** a window with its top exactly at `tileHeight` has a `top` strip; with the top 0.1 cm higher it does not.
  - An 80 × 200 door on a 300 × 240 wall: `net = 72000 − 16000`.
  - `listRows(default)` contains `{kind:"sub", name:"+ reveal (window)", size:"2 × 71 × 18 + 83 × 18 + 83 × 18", area:"+0,55"}`. The last row is `{kind:"sum", name:"Total", area:"24,55"}`.
- [ ] **Step 2:** `npx vitest run src/engine/areas.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `areas.ts`.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): net areas of walls, reveals and the floor`.

---

### Task 5: Polygons, the straight layout and piece counting (spec 6, 7.2 steps 1–3)

**Files:**
- Create: `src/engine/geom.ts`, `src/engine/regions.ts`, `src/engine/layout/start.ts`, `src/engine/layout/straight.ts`, `src/engine/layout/index.ts`, `src/engine/count.ts`
- Test: `src/engine/count.test.ts`

**Interfaces:**
- Consumes: `WallSurface` (Task 4), `outline`, `bboxOf`.
- Produces: `geom.ts`:
  - `rect(x, y, w, h): Poly`;
  - `area(g: Poly | MultiPoly): number`;
  - `intersect(a: MultiPoly | Poly, b: Poly): MultiPoly`;
  - `subtract(a: Poly, holes: Poly[]): MultiPoly`;
  - `bbox(g): {minX, minY, maxX, maxY, w, h}`.
  - All via `polygon-clipping`.
- Produces: `regions.ts`:
  - `wallRegion(w: WallSurface): MultiPoly`: `rect(0, 0, length, tileHeight)` minus the opening cuts.
  - `floorRegion(shape): MultiPoly`: the outline with `y' = bbox.h − y`, i.e. y upwards.
- Produces: `layout/index.ts`:
  - `tileDims(t): {w, h, g}`: `w = rotation 0 ? a : b`, `g = grout / 10`.
  - `layoutTiles(region: MultiPoly, t: TileSettings, surface: Surface): Poly[]`, a dispatcher on `t.pattern`. In this task only `straight`; diamond and herringbone arrive in Task 6.
- Produces: `layout/start.ts`: `axisOrigin(min: number, len: number, size: number, g: number, mode: "center" | "corner"): number`. Returns the position of the left/bottom edge of one tile on the axis. Algorithm (spec 6):

```ts
// corner: min
// center: c = min + len/2; two variants: tile-middle x0 = c - size/2, joint x0 = c + g/2.
// For each variant compute the width of the edge pieces on both sides
// (edge(x0) = ((x0 - min) mod (size+g)) etc.) and pick the variant with the larger min(left, right);
// a tie → tile-middle.
```
- On walls "from the centre" we use `center` horizontally and always `corner` vertically (from the floor). On the floor `center` works in both axes, relative to the region's bbox.
- Produces: `layout/straight.ts`: `straightTiles(box, w, h, g, origin: Pt): Poly[]`. A grid of rectangles covering `box`.
- Produces: `count.ts`:

```ts
export interface Piece { poly: Poly; area: number; whole: boolean; tile: number }
export function countPieces(region: MultiPoly, tiles: Poly[], tileArea: number): { pieces: Piece[]; whole: number; cut: number };
export function narrowPieces(pieces: Piece[], w: number, h: number): Piece[];
```
- Counting rules:
  - Every polygon of the intersection result with an area > 1 cm² is a separate `Piece`.
  - `whole` when `area ≥ tileArea − 0.01`.
  - **Fast path** (Review Focus 5): a tile whose bbox lies inside the region's bbox and does not intersect the bbox of any hole or notch (for a region that is a single rectangle with holes) is whole without calling `intersect`.
  - `narrowPieces`: a cut piece whose bbox has `w' < w/3` or `h' < h/3` (strictly smaller).

- [ ] **Step 1: Write the tests** (the helper `wall(len, h, openings)` builds a `WallSurface`)

```ts
const t = (a, b, grout, start = "corner") => ({ ...defaultTiles("wall"), a, b, grout, start });
const run = (len, h, tt, openings = []) => { const r = wallRegion(wall(len, h, openings)); const { w, h: th } = tileDims(tt);
  return countPieces(r, layoutTiles(r, tt, "wall"), w * th); };
test("300×240, 30×60, grout 0", () => expect(run(300, 240, t(30, 60, 0))).toMatchObject({ whole: 40, cut: 0 }));
test("grout 2 mm", () => expect(run(300, 240, t(30, 60, 2))).toMatchObject({ whole: 27, cut: 13 }));
test("door 80×200 from x=30", () => { const r = run(300, 240, t(30, 60, 0), [door(30, 80, 200)]);
  expect(r.pieces.length).toBe(34); expect(r).toMatchObject({ whole: 28, cut: 6 }); });
test("centre: 310 cm → the joint variant", () => { const r = run(310, 60, t(60, 60, 0, "center"));
  expect(r.pieces.length).toBe(6); expect(r.cut).toBe(2); });
test("corner: 310 cm → a narrow 10 cm strip", () => { const r = run(310, 60, t(60, 60, 0));
  expect(narrowPieces(r.pieces, 60, 60)).toHaveLength(1); });
test("120×120 floor from the centre → 4 whole", () => { /* floorRegion from a 120×120 rect, defaultTiles("floor") a=b=60 grout 0 */ });
test("Review Focus 2: a 60×240 door at the left edge → 32 whole, 0 cut", () =>
  expect(run(300, 240, t(30, 60, 0), [door(0, 60, 240)])).toMatchObject({ whole: 32, cut: 0 }));
```

- [ ] **Step 2:** `npx vitest run src/engine/count.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `geom.ts`, `regions.ts`, `start.ts`, `straight.ts`, `layout/index.ts` and `count.ts`.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): straight layout and piece counting from the layout`.

---

### Task 6: Diamond and herringbone

**Files:**
- Create: `src/engine/layout/diamond.ts`, `src/engine/layout/herringbone.ts`
- Modify: `src/engine/layout/index.ts` (the `diamond` and `herringbone` branches)
- Test: `src/engine/patterns.test.ts`

**Interfaces:**
- Consumes: `straightTiles`, `geom.ts`, `countPieces`.
- Produces: `diamondTiles(box, w, h, g, pivot: Pt): Poly[]`. A straight grid rotated by 45° around `pivot`, covering `box`. `pivot` is the centre of the bbox with `center` (the apex of the rhombus in the middle) and the bottom left corner with `corner`.
- Produces: `herringboneTiles(box, L, S, g, pivot: Pt, axis: "x" | "y"): Poly[]`. Classic herringbone: `L × S` rectangles at ±45° to the pattern axis, in pairs at 90°. The contact point of a pair lies at `pivot`. The construction of the geometry is up to the implementer (spec 13), as long as it passes the tests.
- Pattern axis (spec 6):
  - on walls `y`, with `rotation 90` it changes to `x`;
  - on the floor along the longer side of the bbox, with `rotation 90` along the shorter one.
- No choice of the centre variant.

- [ ] **Step 1: Write the tests** (a 300 × 240 region, grout 0)
  - Diamond 30 × 30 from the centre:
    - `|Σ area(pieces) − 72000| < 1`;
    - `pieces.length ≥ 80` (the area method with no allowance: `ceil(72000 / 900)`).
  - Herringbone 15 × 60:
    - `|Σ area − 72000| < 1`, `pieces.length ≥ 80`;
    - every generated tile is a quadrilateral with sides 15 and 60 (±1e-6) and 90° angles;
    - no two tiles overlap: the sum of the intersection areas of neighbouring pairs < 1e-6.
  - `herringboneTiles(…, "y")` is the set `herringboneTiles(…, "x")` rotated by 90° around `pivot`. Compare the sorted centroids, tolerance 1e-6.
- [ ] **Step 2:** `npx vitest run src/engine/patterns.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `diamond.ts` and `herringbone.ts`, then wire them into `layoutTiles`.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): diamond and herringbone layouts`.

---

### Task 7: Tiles on reveals (spec 7.2 step 4)

**Files:**
- Create: `src/engine/reveals.ts`
- Test: `src/engine/reveals.test.ts`

**Interfaces:**
- Consumes: `RevealStrip` (Task 4), `straightTiles` and `countPieces` (Task 5).
- Produces: `revealTiles(strips: RevealStrip[], a: number, b: number, groutMm: number): number`. The result is for one wall.
- Notation: `L = max(a, b)`, `S = min(a, b)`, `g = groutMm / 10`.
- Variant A, possible when `d ≤ S`: `kA = floor((S + g) / (d + g))` strips of length `L` from one tile.
- Variant B, possible when `d ≤ L`: `kB = floor((L + g) / (d + g))` strips of length `S`.
- For a variant: the number of strips = Σ `ceil(length / (strip length + g))`, and tiles = `ceil(strips / k)`, rounded once per wall. We pick the variant with fewer tiles.
- A strip with `d > L` is counted separately: the region `rect(0, 0, length, d)`, straight layout from the corner, `countPieces`. This number is added to the sum.
- Strips are grouped by depth `d`: formulas A/B are applied separately for each depth on a wall.

- [ ] **Step 1: Write the tests**

```ts
const s = (length, depth, kind = "side") => ({ openingId: "o", kind, length, depth });
test("default window → 3 tiles", () =>
  expect(revealTiles([s(71,18), s(71,18), s(83,18,"top"), s(83,18,"sill")], 59.8, 59.8, 2)).toBe(3));
test("variant B wins", () => expect(revealTiles([s(170, 20)], 30, 60, 0)).toBe(2));
test("only B (d > S)", () => expect(revealTiles([s(170, 40)], 30, 60, 0)).toBe(6));
test("d > L → straight layout", () => expect(revealTiles([s(170, 70)], 30, 60, 0)).toBe(12));
test("no strips", () => expect(revealTiles([], 59.8, 59.8, 2)).toBe(0));
```

- [ ] **Step 2:** `npx vitest run src/engine/reveals.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `reveals.ts`.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): tiles on reveals (variants A/B)`.

---

### Task 8: Area method, height hint, adhesive and grout, purchase, costs, result

**Files:**
- Create: `src/engine/areaMethod.ts`, `src/engine/heightHint.ts`, `src/engine/chem.ts`, `src/engine/cost.ts`, `src/engine/results.ts`
- Test: `src/engine/calc.test.ts`, `src/engine/results.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 2–7.
- Produces:

```ts
areaMethod(netCm2: number, t: TileSettings): number           // ceil(net·(1+waste/100)/((a+g)(b+g)))
type HeightHint = { kind: "whole"; rows: number } | { kind: "cut"; strip: number; down: number; up: number | null } | null;
heightHint(tileHeight: number, roomHeight: number, t: TileSettings): HeightHint
chem(netCm2: number, t: TileSettings, margin = 1.1): { glueKg: number; groutPerM2: number; groutKg: number; bags: number; packs: number }
buy(pcs: number, t: TileSettings): { packs: number | null; m2: number }
interface CostRow { label: "Płytki" | "Klej" | "Fuga"; qty: string; price: string; value: number | null }
interface CostSection { surface: Surface; title: "Ściany" | "Podłoga"; rows: CostRow[]; total: number }
costTable(r: Results, p: Project): { sections: CostSection[]; total: number }
interface SurfaceLayout { region: MultiPoly; pieces: Piece[]; narrow: Piece[]; tiles: Poly[] }
interface Layout { walls: Record<WallId, SurfaceLayout>; floor: SurfaceLayout | null; report: SurfaceReport; issues: Issue[] }
computeLayout(p: Project): Layout
type SurfaceResult = { ok: true; netCm2: number; whole: number; cut: number; revealTiles: number; layoutSum: number;
  layoutTotal: number; areaPcs: number; diffPcs: number; diffPct: number; buy: ReturnType<typeof buy>;
  chem: ReturnType<typeof chem> | null; narrow: number; warnings: string[] } | { ok: false; issues: Issue[] }
type Results = { walls: SurfaceResult; floor: SurfaceResult }
computeResults(p: Project, layout: Layout): Results
```
- Rules:
  - **`heightHint`** (the `suggestHeight()` algorithm from the mockup, with `round1` instead of `Math.round`):
    - `row = h + g`, where `h` is the tile height after rotation;
    - `n = floor((H + g) / row)`, `rest = H − n·row`;
    - `rest < 1` gives `whole`;
    - otherwise `down = n·row − g` and `up = (n+1)·row − g`; `up` = `null` when it exceeds `roomHeight`;
    - for diamond and herringbone returns `null`.
  - **`chem`** (spec 7.6):
    - adhesive `= m²·gluePerM2·margin`;
    - grout `= m²·(A+B)/(A·B)·C·D·1.6·margin`, everything in mm;
    - `bags = ceil(glueKg / bagKg)`, `packs = ceil(groutKg / packKg)`.
  - **`buy`:** `m2 = (packs ? packs·perPack : pcs)·a·b/1e4`.
  - **`computeResults`:**
    - `layoutSum = Σ pieces + revealTiles` over the walls with `tiled`;
    - `layoutTotal = ceil(layoutSum·(1 + breakagePct/100))`;
    - `diffPcs = layoutTotal − areaPcs`, `diffPct = diffPcs / areaPcs · 100`.
    - Issues with `scope "shape"` block both surfaces. Issues with `scope "wall"` block only the walls. Issues with `scope "tiles"` block their own surface.
    - `warnings` for narrow strips (straight layout only): `"Narrow strips at the edge (n). Try changing the starting point."`.
  - **`costTable`:** a row's value = `Math.round(quantity·price)`. An item without a price (`null` or 0) gets `value: null` and is not included in the total. The Adhesive and Grout rows appear only with `chem.on`. The quantity texts as `drawCost()` in the mockup: `"22 packs · 62.94 m²"`, `"5 bags of 25 kg"`, `"1 pack of 2 kg"`. The price texts: `"120 PLN/m²"`, `"70 PLN/bag"`, `"35 PLN/pack"`.

- [ ] **Step 1: Write the tests** `calc.test.ts`

```ts
const W = defaultTiles("wall"), F = defaultTiles("floor");
expect(areaMethod(198929, W)).toBe(61);
expect(areaMethod(46564, F)).toBe(15);
expect(heightHint(232, 269, W)).toEqual({ kind: "cut", strip: 52, down: 179.8, up: 239.8 });
expect(heightHint(239.8, 269, W)).toEqual({ kind: "whole", rows: 4 });
expect(heightHint(260, 269, W)).toMatchObject({ up: null });
expect(heightHint(232, 269, { ...W, pattern: "diamond" })).toBeNull();
const c = chem(198929, W);
expect(c.glueKg).toBeCloseTo(109.4, 1); expect(c.bags).toBe(5);
expect(c.groutPerM2).toBeCloseTo(0.075, 3); expect(c.groutKg).toBeCloseTo(1.64, 2); expect(c.packs).toBe(1);
const ext = chem(247800, { ...W, a: 60, b: 60, chem: { ...W.chem, thickness: 8, gluePerM2: 3.5 } }, 1);
expect(ext.groutKg).toBeCloseTo(2.1, 1); expect(Math.round(ext.glueKg)).toBe(87);
expect(buy(172, { ...W, perPack: 8 })).toEqual({ packs: 22, m2: expect.closeTo(62.94, 2) });
expect(buy(73, W)).toEqual({ packs: 19, m2: expect.closeTo(27.18, 2) });
expect(buy(10, { ...W, perPack: null }).packs).toBeNull();
```
  - For `costTable` build `Results` by hand (`layoutTotal` 172, `perPack` 8 on the walls; the floor with `pricePerM2: null`). Expected:
    - wall rows 7553, 350, 35, `total` 7938;
    - the floor's Tiles row has `value null`;
    - the overall `total` = 7938 + 140 + 35.
- [ ] **Step 2: Write the tests** `results.test.ts`
  - Default project:
    - `walls.ok` and `walls.netCm2 === 198929`;
    - `walls.revealTiles === 3`;
    - `walls.layoutSum === walls.whole + walls.cut + 3`;
    - `walls.layoutTotal === Math.ceil(walls.layoutSum * 1.05)`;
    - `walls.layoutTotal ≥ areaMethod(198929, {...W, wastePct: 0})`;
    - `floor.ok` and `floor.netCm2 === 46564`.
  - A window extending beyond wall A gives `walls.ok === false` with `floor.ok === true`.
  - **Review Focus 4:** herringbone and 59.8 × 59.8 on the walls give `walls.ok === false`, and the issues contain `"Herringbone needs a rectangular tile."`.
  - **Review Focus 5:** a 2 × 2 cm mosaic, 2 mm grout, on the walls and the floor of the default project: `computeResults(p, computeLayout(p))` in < 1500 ms (`performance.now()`).
- [ ] **Step 3:** `npx vitest run src/engine/calc.test.ts src/engine/results.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Implement the five modules.
- [ ] **Step 5:** `npx vitest run`. Expected: PASS.
- [ ] **Step 6:** Commit `feat(engine): area method, adhesive and grout, purchase, cost estimate, results`.

---

### Task 9: Project state, saving and export/import

**Files:**
- Create: `src/state/reducer.ts`, `src/state/storage.ts`, `src/state/schema.ts`
- Modify: `src/engine/types.ts`, `src/engine/defaults.ts` (the default tile height, spec 5.1–5.2) and the `WallSettings` literals in existing tests if `tsc` requires it
- Test: `src/state/state.test.ts`

**Interfaces:**
- Consumes: `defaults.ts`, `newOpening`, `neighbours`, `wallIds`.
- Model change (the engine still reads only `WallSettings.tileHeight`, always the resolved value):
  - `Project.defaultTileHeight: number` — 232 in `defaultProject()`;
  - `WallSettings.customHeight: boolean` — `true` when the wall has its own height; `defaultWalls` gives `false`.
- Produces:

```ts
type Action =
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
  | { type: "setWallColor"; color: string } | { type: "replace"; project: Project } | { type: "reset" };
reducer(p: Project, a: Action): Project
saveProject(p: Project, storage?: Storage): { ok: true } | { ok: false; reason: "quota" | "unknown" }
loadProject(storage?: Storage): Project | null       // key "planner-plytek/project"
exportJson(p: Project): string                       // {"app":"planner-plytek","version":1,"project":…}, 2 spaces
importJson(text: string): { ok: true; project: Project } | { ok: false; message: string }
```
- Rules:
  - `setShapeKind` sets `dims = DEFAULT_DIMS[kind]`, `rotation 0` and `walls = defaultWalls(kind, defaultTileHeight)`. The tile settings and `defaultTileHeight` stay.
  - `setDefaultTileHeight` sets `defaultTileHeight` and the `tileHeight` of every wall with `customHeight: false`. Walls with `customHeight: true` stay unchanged.
  - `setWall` with `tileHeight` sets `customHeight = tileHeight !== defaultTileHeight` (entering a value equal to the default binds the wall back to the default).
  - `resetWallHeight` sets `customHeight: false` and `tileHeight = defaultTileHeight` on the wall.
  - `rotate` changes only `shape.rotation` (+90 mod 360).
  - `setTiles` with a `pattern` change sets `wastePct = WASTE_BY_PATTERN[pattern]`.
  - `updateOpening` with `type: "door"` forces `sill = 0`.
  - `setRoomHeight` clips nothing; `validate` reports tiles that are too tall.
  - `importJson`:
    - bad JSON, a missing `app` or mismatched wall letters give `"This is not a Tile Planner project file."`;
    - `version > 1` gives `"The file comes from a newer version of the app (version N)."`.
  - `loadProject` returns `null` for corrupted data.
  - `saveProject` returns `reason: "quota"` when `setItem` throws a `DOMException` named `QuotaExceededError`.

- [ ] **Step 1: Write the tests**
  - `rotate` four times: `walls` and the openings are identical to the start (`toEqual`), `rotation` 0.
  - `setShapeKind("T")`: 8 walls, each without openings, `tileHeight === 232`, `customHeight === false`. `wallTiles` unchanged.
  - Default and override: `setWall("A",{tileHeight:200})` gives A `200/customHeight true`. Then `setDefaultTileHeight(240)`: A still 200, B 240. `resetWallHeight("A")`: A 240, `customHeight false`. `setWall("B",{tileHeight:240})` leaves B `customHeight false`.
  - `setTiles({pattern:"herringbone"})` gives `wastePct 20`.
  - `addOpening("A","door")` gives `sill 0, tiledReveal false, fromWall "F"`. `addOpening("A","window")` gives `tiledReveal true`.
  - **Review Focus 1:** `setRoomHeight(2)`, then `setRoomHeight(269)`: all `tileHeight` are still 232.
  - Export and import return `toEqual(defaultProject())`. `importJson('{"app":"x"}')` gives the file message. `version: 2` gives the version message.
  - **Review Focus 3:** a fake `Storage` whose `setItem` throws `new DOMException("full", "QuotaExceededError")` gives `{ok:false, reason:"quota"}` and no exception.
  - `loadProject` with `"{broken"` returns `null`.
- [ ] **Step 2:** `npx vitest run src/state/state.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the three modules.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(state): project reducer, local saving, JSON export and import`.

---

### Task 10: App shell, steps 1–2

**Files:**
- Create: `src/state/useProject.ts`, `src/styles.css`, `src/ui/Header.tsx`, `src/ui/NumberField.tsx`, `src/ui/RoomStep.tsx`, `src/ui/ShapeSchema.tsx`, `src/ui/WallsStep.tsx`, `src/ui/WallPicker.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/icons.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `reducer`, `saveProject`, `loadProject`, `exportJson`, `importJson`, `validate`, `heightHint`, `wallSegments`, `neighbours`, `openingX`, `inputDims`, `parseNumber`.
- Produces:
  - `useProject(): { project, dispatch, layout, results, issues, saveError: string | null }`:
    - `layout` and `results` computed in `useMemo` from `project`;
    - autosave in `useEffect` on every change;
    - on `quota` sets `saveError` to `"The project does not fit in the browser storage. Export it to a JSON file or upload a smaller tile photo."`.
  - `<NumberField value: number | null; onChange(v: number | null): void; unit: string; min?: number; allowEmpty?: boolean; invalid?: boolean />`:
    - holds local text;
    - calls `onChange` only for a valid number (≥ `min`, `round1`) or for `null` with `allowEmpty`;
    - invalid text gets the class `invalid`;
    - the text syncs with `value` when the field is not focused.
- Look:
  - `styles.css` carries over the `<style>` block from the mockup (lines 9–276) with no change to the look.
  - The DOM structure and classes of steps 1–2, the header and the small plan are as in the mockup.
  - Left panel: the header pinned to the top (`position: sticky`), with the buttons "Import", "Export" and "New project".
  - "New project" asks `confirm("Start a new project? The current one will be replaced with the default.")`.
  - Export downloads the file `planner-plytek.json`.
  - An import error is shown under the header, and the current project stays untouched.
- Step 1: the shape (□ / L / T), a diagram with letters (entered ones in bold cobalt, calculated ones grey), the ⟳ rotation icon and the dimension fields from `inputDims` plus "Room height".
  - Below it the field "Tiles up to height (default)" (`setDefaultTileHeight`) with the same `heightHint` hint as on a wall; the hint buttons set the default. When the value > the room height, the field has the class `invalid` and the message `"The tile height cannot exceed the room height."`.
- Step 2:
  - A clickable small plan (`WallPicker`, edge-hit as in the mockup). Above the form `Wall E · 148 cm`.
  - The field "Tile this wall" and the field "Tiles up to", under it the `heightHint` hint:
    - `"The top row is a 52 cm strip. No vertical cutting:"` with the buttons `[179.8 cm] [239.8 cm]`;
    - or `"Whole rows only (4) — no vertical cutting."`.
  - By the "Tiles up to" field: when `customHeight: false`, a grey note `default`; when `true`, a link button `Restore the default (232 cm)` (the number from `defaultTileHeight`) sending `resetWallHeight`.
  - `OpeningCard`, per spec 5.3:
    - a header with the type and a bin icon (`aria-label="Remove opening"`);
    - fields Width, Height, `From wall [F▾]` with the distance, From floor (hidden for doors), `Depth` (`title` = the reveal depth hint, `opening.depthHint`);
    - the checkbox "Tiles on the reveal", disabled at depth 0;
    - for a window the hint `"Top edge of the window: 232 cm."`;
    - the opening's issues shown in the card.
  - Under the list the buttons "Dodaj drzwi" and "Dodaj okno" with the coloured icons from the mockup.
- The right column for now shows a scene placeholder and the raw JSON of `results`; Tasks 11–13 will replace them.

- [ ] **Step 1:** Implement the files.
- [ ] **Step 2:** `npm run build`. Expected: no TypeScript errors.
- [ ] **Step 3: Check in the browser** (`preview_start` with the `app` configuration) and compare with the mockup:
  - the default project is an L with letters A–F;
  - ⟳ rotates the plan, and the selected wall and its window stay;
  - typing `59,8` and momentarily clearing the field does not break the view;
  - the hint button sets 239.8;
  - an opening outside the wall shows a warning;
  - the state stays after a reload;
  - export, "New project" and import restore the project;
  - no console errors.
- [ ] **Step 4:** Commit `feat(ui): app shell, room and walls`.

---

### Task 11: Step 3, result cards, List and Cost estimate

**Files:**
- Create: `src/ui/TilesStep.tsx`, `src/ui/LookFields.tsx`, `src/ui/ResultCards.tsx`, `src/ui/ListView.tsx`, `src/ui/CostView.tsx`, `src/ui/Stage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useProject`, `listRows`, `costTable`, `plN`, `m2`, `zl`, `WASTE_BY_PATTERN`.
- Produces: `<Stage view: "iso" | "wall" | "floor" | "list" | "cost" onView />`. This is a tab bar "3D · Wall · Floor · List · Cost estimate" with a view area. "3D", "Wall" and "Floor" will be filled in by Tasks 12–13; until then they are a placeholder.
- Step 3:
  - The "Walls / Floor" switch drives all the fields below, including the "Look" block.
  - Tile fields:
    - size `a × b` with the hint `"Enter the size from the packaging or the technical data sheet"`;
    - grout mm, layout, start, rotation;
    - allowance with a hint giving the range (spec 7.3), e.g. `"Guides: 5–10 %. In small rooms, take the upper limit."` (for diamond 15–20 %, for herringbone 15–25 %);
    - breakage %;
    - price PLN/m² with the hint `"Cost is counted from whole packs, because that is how you buy tiles in a shop. The price breakdown is in the Cost estimate view."`;
    - pcs per pack with the note `"1.43 m² per pack"`.
  - The "Herringbone" option is `disabled` when `a === b`, with `title="Herringbone needs a rectangular tile"`.
  - "Count adhesive and grout" shows the fields thickness, adhesive kg/m², bag kg, bag price, grout pack kg, pack price (a 2-column grid as in the mockup). Below them the hint from the mockup's `glueHint()`, verbatim.
  - `LookFields` (spec 6, the "look" item):
    - walls: Tile, Grout, Untiled wall;
    - floor: Tile, Grout;
    - the button "Upload a wall/floor tile photo"; Task 14 will wire up its action.
- `ResultCards` (spec 7.4):
  - net m², pieces from the layout (whole / cut), the main result with the breakage allowance (highlighted), m² to buy;
  - pieces from the area method, the difference in pcs and %;
  - packs with `plN`;
  - adhesive `"5 bags (109.4 kg)"` and grout `"1 pack (1.6 kg)"`;
  - warnings and issues.
  - No prices. When `ok === false`, the card shows the issues instead of numbers.
- `ListView` renders `listRows` (classes `sub`, `off`, `sum` as in the mockup).
- `CostView` renders `costTable`: the columns Item, Quantity, Price, Value, a group row, the totals "Walls total", "Floor total" and "Total", and "—" for an item without a price.

- [ ] **Step 1:** Implement the components.
- [ ] **Step 2:** `npm run build`. Expected: no errors.
- [ ] **Step 3: Check in the browser:**
  - List: "Walls total 19.89", "Floor 4.66", "Total 24.55".
  - Cards: walls 19.89 m² net, floor 4.66 m².
  - Changing the grout or the tile refreshes the cards.
  - Cost estimate: a floor price of 0 gives "—" and a smaller total.
  - Switching off "Count adhesive and grout" hides the fields and rows.
  - The Walls/Floor switch also changes the colours in "Look".
  - A square tile disables "Herringbone".
  - No console errors.
- [ ] **Step 4:** Commit `feat(ui): tiles, result cards, surface list and cost estimate`.

---

### Task 12: Wall and floor views (SVG, spec 8.1)

**Files:**
- Create: `src/viz/WallElevation.tsx`, `src/viz/FloorPlan.tsx`
- Modify: `src/ui/Stage.tsx`

**Interfaces:**
- Consumes: `Layout` (`walls[id].pieces/narrow/region`, `floor`), `WallSurface`, `wallSegments`, colours from `Look` and `wallColor`.
- Produces:
  - `<WallElevation wall: WallSurface; layout: SurfaceLayout | undefined; roomHeight; look: Look; wallColor />`.
  - `<FloorPlan shape; layout: SurfaceLayout | null; look: Look />`.
- Wall view:
  - a view from the inside, y upwards (the SVG axis flipped);
  - the wall background in `wallColor` at full height, grout in `groutColor` under the tiles;
  - pieces from `pieces`: whole in `tileColor`, cut in the shade `CUT` `#DCE2F2`, narrow with a red outline `#D0342C`;
  - openings outlined, the tile height line, dimensions (length, tile height, opening positions).
- Floor view: the outline, pieces and wall letters at the edges (like `drawFloor()` in the mockup).
- Both views draw exactly the polygons from `computeLayout`. They recalculate nothing.

- [ ] **Step 1:** Implement both components and wire them into the "Wall" and "Floor" tabs.
- [ ] **Step 2:** `npm run build`. Expected: no errors.
- [ ] **Step 3: Check in the browser:**
  - wall A has an 83 × 71 window with its top at 232; the number of pieces in the drawing = `whole + cut` from the card for that wall alone (check via `preview_eval`, counting the `[data-piece]` elements);
  - a start "from the corner" on wall C (30 cm) gives a red outline on a narrow strip, if one appears;
  - an L floor with letters A–F;
  - the diamond and herringbone layouts draw correctly;
  - no console errors.
- [ ] **Step 4:** Commit `feat(viz): wall and floor views with the tile layout`.

---

### Task 13: 3D view (Three.js, spec 8.2)

**Files:**
- Create: `src/viz/scene/front.ts`, `src/viz/scene/build.ts`, `src/viz/Scene3D.tsx`
- Test: `src/viz/scene/front.test.ts`
- Modify: `src/ui/Stage.tsx`

**Interfaces:**
- Consumes: `wallSegments`, `outline`, `bboxOf`, `Layout`, `surfaceReport`, `openingX`.
- Produces: `isFrontWall(seg: Segment, azimuth: number, center: Pt): boolean`:
  - `camDir = [sin az, cos az]` (in the plan, y downwards);
  - a wall is in front when `dot(seg.out, camDir) ≥ −0.02` **or** `dot(mid − center, camDir) > 1` (the rule from `drawIso()` in the mockup and spec 8.2).
- Produces: `buildRoom(p: Project, layout: Layout, selected: WallId | null, azimuth: number): THREE.Group`:
  - the floor and the back walls with tiles: pieces from `layout` as one merged `BufferGeometry` per surface (`mergeGeometries`), in front of the grout plane;
  - front walls as dashed outlines at full height with the tile height line and the outline of the openings, without fill;
  - openings with reveals: sides, lintel, window sill, glass or the door leaf in the depth;
  - on reveals with tiles, a grid continuing the wall grid, tiles only up to `tileHeight` (the rules from `drawReveal()` in the mockup);
  - the selected wall with a cobalt outline `#1E3A9E`.
- `Scene3D`:
  - an orthographic or perspective camera (the implementer's decision), a fixed elevation of 35°;
  - horizontal mouse dragging changes `azimuth` (start 0.65 rad), the wheel zooms;
  - during dragging `user-select: none` on `document.body`;
  - the group is rebuilt when `project`, `azimuth` or `selected` changes;
  - `dispose()` of geometries and materials on unmount.

- [ ] **Step 1: Write the test** `front.test.ts`

```ts
const front = (s, az) => { const segs = wallSegments(s), b = bboxOf(outline(s));
  return segs.filter(w => isFrontWall(w, az, [b.w / 2, b.h / 2])).map(w => w.id); };
expect(front({ kind: "rect", dims: { A: 320, B: 260 }, rotation: 0, roomHeight: 269 }, 0.65)).toEqual(["B", "C"]);
expect(front(defaultProject().shape, 0.65)).toEqual(["B", "C", "D", "E"]);
```

- [ ] **Step 2:** `npx vitest run src/viz/scene/front.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `front.ts`, `build.ts` and `Scene3D.tsx`, then wire up the "3D" tab.
- [ ] **Step 4:** `npx vitest run && npm run build`. Expected: PASS and a build with no errors.
- [ ] **Step 5: Check in the browser:**
  - dragging to rotate does not select the letters;
  - walls B–E are outlines at the start;
  - through the window on A you can see the reveal with tiles, and the joints match the wall;
  - the door on E has no tiles on the reveal;
  - a change of tile or grout colour is visible in 3D;
  - a 2 × 2 mosaic does not block the view (smooth rotation);
  - no console errors.
- [ ] **Step 6:** Commit `feat(viz): 3D view of the room`.

---

### Task 14: Tile photo (spec 8.3)

**Files:**
- Create: `src/viz/photo.ts`, `src/ui/PhotoCrop.tsx`
- Test: `src/viz/photo.test.ts`
- Modify: `src/ui/LookFields.tsx`, `src/viz/WallElevation.tsx`, `src/viz/FloorPlan.tsx`, `src/viz/scene/build.ts`

**Interfaces:**
- Consumes: the `setLook` action, `Look.photo`.
- Produces:
  - `fitWithin(w: number, h: number, max = 1024): { w: number; h: number }`;
  - `averageColor(rgba: Uint8ClampedArray): string` in the format `#rrggbb`;
  - `tileFlip(index: number): 0 | 180`, a deterministic hash of the tile index, so the rotation does not change on every render.
- `PhotoCrop`, a modal window:
  - the loaded file;
  - the user marks the rectangle of one tile (dragging);
  - the crop on a `canvas`, scaled by `fitWithin`;
  - saved with `toDataURL("image/jpeg", 0.85)` to `look.photo`;
  - a suggestion `tileColor = averageColor(the central 50 % of the crop)`;
  - the button "Remove the photo" clears `photo`.
- Texture:
  - in SVG a `<pattern>` with the image per piece;
  - in 3D through UVs per tile, rotated with the tile (diamond, herringbone) and by `tileFlip`;
  - without a photo the colour stays; the grout is always in its own colour.

- [ ] **Step 1: Write the tests**
  - `fitWithin(4000, 3000)` gives `{w:1024, h:768}`; `fitWithin(500, 400)` leaves the dimensions unchanged.
  - `averageColor(new Uint8ClampedArray([255,0,0,255, 0,0,255,255]))` gives `"#800080"`.
  - `tileFlip(7) === tileFlip(7)`, and the set `tileFlip(0..99)` contains both 0 and 180.
- [ ] **Step 2:** `npx vitest run src/viz/photo.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `photo.ts`, `PhotoCrop.tsx` and wire up the texture.
- [ ] **Step 4:** `npx vitest run && npm run build`. Expected: PASS.
- [ ] **Step 5: Check in the browser:**
  - a photo > 5 MB uploads and is downsized;
  - the texture is visible in the view and in 3D, and in diamond it is rotated with the tile;
  - **Review Focus 3:** with an overfull `localStorage` (fill it via `preview_eval`) a message appears and the app keeps working;
  - the export contains `photo` as a data URL.
- [ ] **Step 6:** Commit `feat(viz): tile photo as a texture`.

---

### Task 15: Final verification

**Files:**
- Modify: `README.md` (create): how to run (`npm install`, `npm run dev`, `npm test`, `npm run build`), opening `dist/index.html` with a double-click.

- [ ] **Step 1:** `npx vitest run`. Expected: all tests PASS.
- [ ] **Step 2:** `npm run build`. Expected:
  - `ls dist` shows only `index.html`;
  - `grep -c '<script type="module"' dist/index.html` → 1, an inline script;
  - no `src="/`.
- [ ] **Step 3:** Open `dist/index.html` via `file://` in a browser (`open dist/index.html`). Expected: the app works without a server, the 3D view renders, no console errors.
- [ ] **Step 4: Walk through the spec 12 scenario in the UI:**
  - the default project shows 19.89 / 4.66 m²;
  - adhesive on the walls "5 bags (109.4 kg)", grout "1 pack (1.6 kg)";
  - in the Cost estimate adhesive 350 PLN and grout 35 PLN.
- [ ] **Step 5:** Commit `docs: README with run instructions`.
