# Zones on a wall Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third opening type, a "zone" (a rectangle on a wall with or without tiles, with an optional depth = a recess), counted in the engine and drawn in the wall elevation and in 3D.

**Architecture:** `Opening.type` gets the value `"zone"` and a `tiled` field. The wall's tile region is built in one place (`wallRegion`) as `(rectangle up to tileHeight, if the wall has tiles) ∪ (zones with tiles) − (doors, windows, zones without tiles)`; the counting, the SVG and 3D take the same region. A zone's depth uses the existing reveal-strip mechanism (`revealTiles`).

**Tech Stack:** TypeScript 7 (strict), React 19, Three.js, polygon-clipping, Vitest 5, Vite 8.

**Spec:** `docs/superpowers/specs/2026-12-19-strefy-na-scianie-design.md` (approved). Earlier design: `docs/superpowers/specs/2026-12-19-kalkulator-plytek-design.md`.

## Global Constraints

- Anti-goal: a project without zones is counted **exactly** as today. Existing tests (among others `surfaceReport` for `defaultProject()`: `wallsNet` 198929, `floor` 46564) must pass with no change of the expected values.
- `Opening.type` = `"door" | "window" | "zone"`; a new field `tiled: boolean` only for `zone`.
- `newOpening("zone", left)`: 90 × 200, `sill` 0, `tiled` true, `revealDepth` 0.
- A wall with "Tile this wall" switched off, but with a zone with tiles, is counted only from the zones; without such zones it is still 0 m².
- Overlap is an error only between elements that cut (doors, windows, zones without tiles). A zone with tiles may overlap anything.
- Interface texts in English, sentences starting with a capital: "+ Zone", "Tiles in the zone", "Top edge: X cm", the label in the elevation "zone".
- An old save (without zones) must still load without migration.
- A commit after each task, by path (`git add -- <files>`), footer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Tests: `npx vitest run`, types: `npx tsc --noEmit`.

## Review Focus

- A zone with tiles overlapping a door or window: the door cuts the zone out, no validation error and no double counting of m².
- Two zones with tiles overlapping each other: the region is the union, m² counted once.
- A zone with tiles extending beyond the wall or above the room height: a validation message, no exception in the engine and in 3D.
- A wall without tiles with a zone with tiles: m² only from the zone, the wall elevation does not show the message "You are not tiling this wall", in 3D the wall background stays painted.
- A zone with tiles and depth 0, and a zone with depth > 0 at `sill` 0 (bottom on the floor): no "bottom" strip, no degenerate geometry in 3D.

---

### Task 1: Model, factory, schema, reducer

**Files:**
- Modify: `src/engine/types.ts`, `src/engine/openings.ts`, `src/state/schema.ts`
- Test: `src/engine/validate.test.ts` (the `newOpening` section), `src/state/state.test.ts`

**Interfaces:**
- Produces: `Opening.type: "door" | "window" | "zone"`; `Opening.tiled?: boolean` (present and `true`/`false` for `zone`, absent for doors and windows); `newOpening("zone", left)`.
- Produces: a helper `isCutting(o: Opening): boolean` in `openings.ts`: `true` for doors, windows and a zone with `tiled === false`; `false` for a zone with tiles.

- [ ] **Step 1: Tests.** In `validate.test.ts` (`describe("newOpening")`): `newOpening("zone","B")` has `toMatchObject({ type: "zone", width: 90, height: 200, sill: 0, tiled: true, revealDepth: 0, tiledReveal: true, offset: 0, fromWall: "B" })`. `isCutting` returns in turn `true`, `true`, `false` (a zone with tiles), `true` (a zone with `tiled:false`). In `state.test.ts`: the `addOpening` action with `openingType: "zone"` adds a zone with `tiled: true`; `updateOpening` allows changing the zone's `sill` (for a door it still forces 0); `parseProject` accepts a project with a zone, rejects a zone without the `tiled` field (boolean) and still accepts an old save without zones.
- [ ] **Step 2: Run** `npx vitest run src/engine/validate.test.ts src/state/state.test.ts` — expected FAIL (no `zone` type).
- [ ] **Step 3: Implementation.** `types.ts`: extend `type` and add `tiled?: boolean`. `openings.ts`: a `zone` branch in `newOpening` and `export function isCutting(o: Opening): boolean`. `schema.ts` (`validOpening`): accept `"zone"`; for `zone` require `typeof tiled === "boolean"`, for the others ignore it. The reducer needs no changes beyond the test (the `openingType` action type takes `Opening["type"]`; if it has its own type, extend it).
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit` — expected PASS, 0 type errors (the compiler will point out the places with `type === "door" ? … : …`; fix them so that `zone` behaves like a window until later tasks give it its own logic).
- [ ] **Step 5: Commit** `feat: opening type "zone" in the model and schema`.

### Task 2: Engine — region, surface report, results

**Files:**
- Modify: `src/engine/geom.ts`, `src/engine/areas.ts`, `src/engine/regions.ts`, `src/engine/results.ts`
- Test: `src/engine/geom.test.ts` (or the existing geom test file), `src/engine/areas.test.ts`, `src/engine/results.test.ts` (create if missing)

**Interfaces:**
- Consumes: `isCutting` from Task 1.
- Produces: `union(a: MultiPoly, b: MultiPoly): MultiPoly` in `geom.ts` (through `polygonClipping.union`).
- Produces: `OpeningCut.type: "door" | "window" | "zone"`.
- Produces: `WallSurface.zones: OpeningCut[]` (zones with tiles, clipped to the wall and the room height; `cuts` contains only cutting elements) and `WallSurface.hasTiles: boolean` = `tiled || zones.length > 0`. `WallSurface.tiled` still means the wall's switch.
- Produces: `wallRegion(w: WallSurface): MultiPoly` — the only source of the tile region for counting, SVG and 3D.

- [ ] **Step 1: `union` tests.** Two overlapping rectangles give one polygon with an area equal to the sum minus the common part; an empty list gives an empty result.
- [ ] **Step 2: `surfaceReport` tests** (the `rectWith` helper from `areas.test.ts`, wall A = 300 cm, `roomHeight` 260):
  - A zone with tiles 100 × 200 at `tileHeight` 120 on a wall with tiles: `net` = `300·120 + 100·(200−120)` (the area above `tileHeight` is added), no strips at `revealDepth` 0.
  - The same on a wall with `tiled:false`: `net` = `100·200`, `hasTiles` true, `tiled` false.
  - A wall `tiled:false` without zones: `net` 0, `hasTiles` false (as today).
  - A zone without tiles 100 × 200 on a wall with tiles up to 232: `cuts` has it with `type:"zone"`, `net` decreases by `100·200`.
  - A zone with tiles `revealDepth` 10, `sill` 50, `height` 100, top edge < `roomHeight`: strips `side`×2 (length 100), `top` (width), `sill` (width, "bottom"); `revealArea` = the sum of the areas. At `sill` 0 no "bottom" strip. With the top edge equal to `roomHeight` no "top" strip.
  - A door overlapping a zone with tiles: the zone's `net` reduced by the common part.
  - Two overlapping zones with tiles: `net` = the area of the union.
  - Regression: `surfaceReport(defaultProject())` still `wallsNet` 198929 (existing test).
- [ ] **Step 3: `computeResults`/`computeLayout` tests:** a wall `tiled:false` with a zone with tiles has `layout.walls[id]` and enters the tile count and cost; a zone with tiles `revealDepth` > 0 adds reveal tiles to the sum.
- [ ] **Step 4: Run** the tests — FAIL.
- [ ] **Step 5: Implementation.**
  - `areas.ts`, `surfaceReport`: remove the early exit for `!ws.tiled`; instead `hasTiles`, and the shape of the report for a wall without tiles and without zones stays as today (`net` 0, empty arrays). For a zone with tiles: the upper limit = `roomHeight` (not `tileHeight`), an entry in `zones`. For the other elements the `hIn` logic relative to `tileHeight` unchanged. Strips for a zone: sides always, top when the top edge < `roomHeight`, "bottom" (`kind:"sill"`) when `sill` > 0; a zone with tiles always uses strips (ignores `tiledReveal`), a zone without tiles and a window as today. `net` = the area of `wallRegion` + `revealArea`; for projects without zones the result must be numerically identical to today's `gross − cuts + revealArea` (the regression test guards the rounding; if they differ by rounding, keep the old formula when `zones` is empty).
  - `regions.ts`: `wallRegion(w)` = `subtract(union(base, ...zones), cuts)`, where the base is `rect(0,0,length,tileHeight)` only when `w.tiled`.
  - `results.ts`: replace the condition for creating `layout.walls[id]` and the `computeResults` filters from `w.tiled` to `w.hasTiles` (keeping `tileHeight`/`length` > 0 for the base; a wall with zones only does not require `tileHeight` > 0).
  - `listRows`: the labels "door"/"window"/"zone" and the rows "+ zone", "− zone", "+ reveals (zone)" according to rule 6 of the spec.
- [ ] **Step 6: Run** `npx vitest run && npx tsc --noEmit` — PASS.
- [ ] **Step 7: Commit** `feat: engine counts zones on a wall`.

### Task 3: Validation

**Files:**
- Modify: `src/engine/validate.ts`
- Test: `src/engine/validate.test.ts`

**Interfaces:**
- Consumes: `isCutting`.

- [ ] **Step 1: Tests** (messages: `OUT` "The opening extends beyond the wall.", `OVERLAP` "The openings on this wall overlap."):
  - A zone extending beyond the wall length gives `OUT`.
  - A zone whose top edge (`sill + height`) > `roomHeight` gives the message "The zone extends above the room height.".
  - A zone with tiles overlapping a window, a door and a second zone with tiles: no error.
  - A zone without tiles overlapping a window: `OVERLAP`. Two overlapping windows: still `OVERLAP`.
- [ ] **Step 2: Run** the tests — FAIL.
- [ ] **Step 3: Implementation.** In the overlap check take into account only pairs in which both elements satisfy `isCutting`. The "outside the wall" check covers all types. Add a top-edge check against `roomHeight` for `zone`.
- [ ] **Step 4: Run** `npx vitest run` — PASS.
- [ ] **Step 5: Commit** `feat: zone validation`.

### Task 4: Editing interface

**Files:**
- Modify: `src/ui/WallsStep.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/icons.tsx`, `src/ui/WallPicker.tsx`
- Test: the existing UI tests in `src/ui/` (add cases to the `WallsStep`/`OpeningCard` test file if it exists; otherwise create `src/ui/zone.test.tsx` modelled on the existing component tests)

**Interfaces:**
- Consumes: the reducer actions `addOpening` (with `openingType: "zone"`) and `updateOpening` from Task 1.
- Produces: `ZoneIcon` in `icons.tsx`; a "+ Zone" button.

- [ ] **Step 1: Tests.** A click on "+ Zone" adds a card with the heading "Zone" with the "Tiles in the zone" switch checked; fields like a window (including "From floor"); the hint "Top edge: X cm" (X = `sill + height`); for a zone with tiles the "Tiles on the reveal" switch is inactive/hidden, for a zone without tiles it works as for a window (active for depth > 0). `WallPicker`: a wall with `tiled:false` but with a zone with tiles is not drawn as disabled (a solid line).
- [ ] **Step 2: Run** the tests — FAIL.
- [ ] **Step 3: Implementation** according to the "Interface" section of the spec. The "Tiles in the zone" switch sends `updateOpening` with `tiled`. `ZoneIcon` in the style of `DoorIcon`/`WindowIcon` (a rectangle with a grid hatch).
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit` and check in the browser (`preview_start`): adding a zone, switching the tiles, the depth.
- [ ] **Step 5: Commit** `feat: zone card and Zone button`.

### Task 5: Wall elevation (SVG)

**Files:**
- Modify: `src/viz/WallElevation.tsx`
- Test: `src/viz/WallElevation.test.tsx` (if it exists; otherwise add a simple render test modelled on the tests in `src/viz/`)

**Interfaces:**
- Consumes: `WallSurface.zones`, `hasTiles`, `OpeningCut.type`, `layout.walls[id]` from Task 2.

- [ ] **Step 1: Tests.** A wall `tiled:false` with a zone with tiles renders the zone's tiles and does **not** show "You are not tiling this wall"; a wall `tiled:false` without zones still shows the message. A zone without tiles renders a grey opening with the label "zone". The "tiles up to X cm" line is drawn only when `wall.tiled`.
- [ ] **Step 2: Run** the tests — FAIL.
- [ ] **Step 3: Implementation.** Replace the early exit with the condition `!wall.hasTiles || !layout`. Always draw the wall background (`wallColor`), the grout and the tile layers from `layout`, the openings from `wall.cuts` (the label "zone" for `zone`). Take the tile region only from `layout`/`wallRegion` (no own geometry).
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit`; check the shower in the browser: a wall up to 120 cm + a zone up to the ceiling.
- [ ] **Step 5: Commit** `feat: zones in the wall elevation`.

### Task 6: 3D view

**Files:**
- Modify: `src/viz/scene/build.ts`
- Test: `src/viz/scene/build.test.ts` (if it exists; otherwise a test counting objects/meshes for a scene with a zone — modelled on the existing scene tests)

**Interfaces:**
- Consumes: `wallRegion`, `WallSurface.zones`, `hasTiles`, `isCutting`.

- [ ] **Step 1: Tests.** The scene for a wall `tiled:false` with a zone with tiles (depth 0) contains the tile mesh and the painted wall background; a zone with tiles and depth > 0 adds the recess geometry (more vertices than the depth-0 variant); a zone without tiles is an opening like a window (painting without the zone rectangle). No exception for a zone with `sill` 0 and for a top edge equal to the room height.
- [ ] **Step 2: Run** the tests — FAIL.
- [ ] **Step 3: Implementation in `wallNode`.**
  - `tiledHere` = `ws.tiled || a zone with tiles`; the "tileHeight" line in the outline only for `ws.tiled`.
  - Openings in `paint`: elements with `isCutting`, and also zones with tiles and `revealDepth` > 0 (a recess). A zone with tiles and depth 0 does not cut the painting (the tiles lie on it).
  - Tiles: the region from `wallRegion`. For recesses split the region: the part inside the recess rectangle is drawn on the plane set back by `revealDepth` (into the wall), the rest on the wall plane. Grout for both parts.
  - Recess reveal strips through `addReveal` with `tiled` = true and `d` = `revealDepth`; the "beyond" colour for a zone with tiles is the grout colour (the back wall is covered with tiles), for a zone without tiles `WINDOW_BEYOND`. The recess without a photo texture, like the reveals (a decision from the spec).
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit`; in the browser look at the 3D recess (depth 0 and 10 cm, a wall with tiles and without) and the smoothness of rotation.
- [ ] **Step 5: Commit** `feat: zones and recesses in the 3D view`.

---

## Self-review

- **Spec coverage:** model and factory (Task 1), rules 1–7 (Task 2), validation (Task 3), interface (Task 4), elevation (Task 5), 3D (Task 6), state and import (Task 1). The anti-goal is guarded by the regression in Task 2.
- **Name consistency:** `isCutting`, `union`, `wallRegion`, `WallSurface.zones`, `WallSurface.hasTiles`, `OpeningCut.type` defined in Tasks 1–2 and used further on unchanged.
- **The plan's own decisions (beyond the spec):** the "bottom" strip only for `sill` > 0, the "top" strip only when the top edge < `roomHeight`; the message "The zone extends above the room height."; the recess "beyond" colour = the grout colour.
