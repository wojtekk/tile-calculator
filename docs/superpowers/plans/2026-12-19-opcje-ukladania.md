# Opcje układania (tile layout options) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an "Opcje układania" panel: ordered, tickable layout rules (start from the entry-door wall, avoid narrow strips, centre on the view axis, align wall joints with floor joints) that decide where the "Prosto" tile grid starts, shared by 2D, 3D and the counts.

**Architecture:** A pure `planOrigins` cascade (`src/engine/layout/rules.ts`) starts from the old "Start" baseline and walks the ordered rule list; a rule that decides an axis claims it. `layoutTiles` uses it for the "Prosto" pattern, `SurfaceLayout` exposes the chosen `origin` and `applied` rules, and the 3D scene reads that origin instead of computing its own. Rules and the entry door live in `Project` (`layoutRules`, `entryDoorId`), with old saves meaning "all rules off".

**Tech Stack:** Vite 8, TypeScript 7 strict, React 19, Three.js, polygon-clipping, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-19-opcje-ukladania-design.md` (approved in Plannotator). Executors read it too.

## Global Constraints

- Run all commands from the worktree `/Users/wojciech.krawczyk@m10s.io/IdeaProjects/wojciech-krawczyk/planner-plytek/.claude/worktrees/uklad-plytek-opcje`. Never `cd` elsewhere; never develop in the main checkout.
- Checks after each task: `npx tsc --noEmit` clean and `npm test` green (Vitest). Project version stays `1`.
- Rule ids and surfaces (verbatim): `doorWall` (floor), `noNarrow` (floor + wall), `viewAxis` (floor), `wallsMatchFloor` (wall).
- Default order: floor `doorWall`, `noNarrow`, `viewAxis`; wall `noNarrow`, `wallsMatchFloor`. Default on: `doorWall`, `noNarrow`. Others off.
- Labels (verbatim): "Zacznij od ściany z drzwiami wejściowymi", "Unikaj wąskich pasków (< ⅓ płytki)", "Wyśrodkuj na osi widoku od drzwi", "Pionowe fugi ścian w linii z fugami podłogi". Panel title "Opcje układania". Door checkbox "Drzwi wejściowe". Inactive caption "Dotyczy układu Prosto". No-door line "Brak drzwi — zasady o drzwiach pominięte." Start field caption "używane, gdy żadna zasada nie ma zastosowania". Hint "Jeśli w korytarzu jest ta sama płytka, ustaw start tak, by fugi przechodziły przez próg."
- Narrow threshold is the same as `narrowPieces` in `src/engine/count.ts`: a piece narrower than `w/3` or `h/3` (minus EPS).
- Rules apply only to pattern `straight`. Karo and Jodełka are unchanged.
- Backward compatibility: a saved project without `layoutRules` loads with all rules **off** and `entryDoorId: null`, and must give identical tiles to before. `defaultProject()` gets the defaults.
- Area results of `defaultProject()` must not change (`wallsNet` 198929, floor 46564). Pinned tile counts may change only because of the new default rules; update those pins deliberately.
- Style: match existing code (terse, strict types, no new dependencies). Commit by path; every commit message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. No push, no merge.
- Rulings (made while planning, spec is silent): (a) `doorWall` and `viewAxis` claim their axis whenever an entry door exists (even if the value equals the baseline) and are reported in `applied`; `noNarrow` and `wallsMatchFloor` claim/report only when they change the origin. (b) `EntryDoor` and `WallLink` are stored in floor-region coordinates (y up), not as `Segment`. (c) The door-card checkbox is checked only when `entryDoorId === o.id`; when the id is `null` the first door is used and a hint says so.

## Review Focus

1. Entry door on an inner wall of an L/T room (not on a bbox edge): the grid must anchor on that wall's line (Task 2 unit test + Task 4 integration test on the default L project).
2. Stale or removed `entryDoorId`, and a project with no doors while `doorWall` is on: no crash, baseline origin, UI line "Brak drzwi — zasady o drzwiach pominięte." (Tasks 1, 2, 5).
3. Tile rotation 90 and all four room rotations: `w`/`h` swap and the wall's interior side flips; the grid must still start with a full tile at the door wall (Task 2).
4. Old saves and imports: no `layoutRules` loads with rules off and identical tiles; garbage `layoutRules` is rejected, not half-loaded (Task 1, Task 4).
5. Patterns other than straight and rules that cannot apply (no floor yet for `wallsMatchFloor`): ignored, no origin change, panel inactive for Karo/Jodełka (Tasks 2, 4, 5, 7).

---

### Task 1: Data model, defaults, schema, reducer

**Files:**
- Modify: `src/engine/types.ts`, `src/engine/defaults.ts`, `src/state/schema.ts`, `src/state/reducer.ts`
- Test: `src/state/state.test.ts`

**Interfaces:**
- Produces (types.ts): `type RuleId = "doorWall" | "noNarrow" | "viewAxis" | "wallsMatchFloor"`; `interface RuleState { id: RuleId; on: boolean }`; `interface LayoutRules { floor: RuleState[]; wall: RuleState[] }`; `Project` gains `layoutRules: LayoutRules` and `entryDoorId: string | null`.
- Produces (defaults.ts): `RULES_BY_SURFACE: Record<Surface, RuleId[]>` (default order above), `defaultRules(): LayoutRules` (defaults on/off per Global Constraints), `offRules(): LayoutRules` (same order, all off). `defaultProject()` sets `layoutRules: defaultRules()`, `entryDoorId: null`.
- Produces (reducer.ts) actions: `{ type: "setRule"; surface: Surface; id: RuleId; on: boolean }`, `{ type: "moveRule"; surface: Surface; id: RuleId; dir: -1 | 1 }` (no-op at the ends), `{ type: "setEntryDoor"; id: string | null }`. `removeOpening` and `setShapeKind` reset `entryDoorId` to `null` when it pointed at a removed door.
- Produces (schema.ts): `parseProject` fills `layoutRules = offRules()` and `entryDoorId = null` when absent; when present it normalises each list (drop unknown ids, drop duplicates, drop ids not valid for that surface, append missing ids of that surface as off) and returns `null` if `layoutRules` is not an object with array `floor`/`wall` of `{id: string, on: boolean}` or if `entryDoorId` is neither string nor null.

- [ ] **Step 1: Write failing tests** in `state.test.ts`: `defaultProject().layoutRules` equals `defaultRules()` with `doorWall` and `noNarrow` on in both lists as specified; `moveRule` floor `noNarrow` dir -1 swaps it above `doorWall`, and `moveRule` on the first item with dir -1 returns an equal list; `setRule` toggles only that rule; `setEntryDoor` sets and clears; `removeOpening` of the entry door sets `entryDoorId` to `null` while removing another door keeps it; `parseProject` of a default project with `layoutRules` and `entryDoorId` deleted returns a project equal to `{...defaultProject(), layoutRules: offRules(), entryDoorId: null}`; `parseProject` returns `null` for `layoutRules: "x"`, for `layoutRules: { floor: [], wall: 3 }` and for `entryDoorId: 5`; unknown/duplicate ids in a list are dropped and missing ones appended off (e.g. floor `[{id:"viewAxis",on:true}]` becomes `viewAxis` on, `doorWall` off, `noNarrow` off).
- [ ] **Step 2: Run** `npm test -- src/state/state.test.ts`. Expected: FAIL (types/actions missing).
- [ ] **Step 3: Implement** the types, defaults, schema and reducer changes above. Other `Project` literals in tests/fixtures that fail `tsc` get the two new fields.
- [ ] **Step 4: Run** `npx tsc --noEmit` and `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `git add src/engine/types.ts src/engine/defaults.ts src/state/schema.ts src/state/reducer.ts src/state/state.test.ts` (plus any fixtures touched) then `git commit -m "feat(state): layout rules and entry door in the project"`.

---

### Task 2: `planOrigins` — doorWall and noNarrow

**Files:**
- Create: `src/engine/entry.ts`, `src/engine/layout/rules.ts`
- Modify: `src/engine/layout/start.ts` (export the helper below)
- Test: `src/engine/layout/rules.test.ts`, `src/engine/entry.test.ts`

**Interfaces:**
- Consumes: `axisOrigin` (start.ts), `tileDims` (layout/index.ts), `wallSegments`/`outline`/`bboxOf`/`neighbours` (shape.ts), `openingX` (openings.ts), `Box` (geom.ts), `RuleState`/`RuleId` (Task 1).
- Produces (start.ts): `narrowestPiece(min: number, len: number, size: number, g: number, x0: number): number` — the existing inner `narrowest` of `axisOrigin`, exported and reused by it (behaviour of `axisOrigin` unchanged).
- Produces (rules.ts):
  - `interface EntryDoor { axis: "x" | "y"; line: number; interiorPositive: boolean; centre: number }` — floor-region coordinates (y up): `axis` is the axis perpendicular to the door wall, `line` its coordinate on that axis, `interiorPositive` whether the room lies at larger coordinates, `centre` the door centre on the other axis.
  - `interface FloorGrid { origin: Pt; w: number; h: number; g: number }`, `interface WallLink { axis: "x" | "y"; start: number; dir: 1 | -1 }` (used in Task 7; declare here).
  - `interface PlanCtx { rules: RuleState[]; entry: EntryDoor | null; floor: FloorGrid | null; wall: WallLink | null }`, `const NO_RULES: PlanCtx` (empty rules, nulls).
  - `interface OriginPlan { x0: number; y0: number; applied: RuleId[] }`.
  - `planOrigins(box: Box, t: TileSettings, surface: Surface, ctx: PlanCtx): OriginPlan`.
- Produces (entry.ts): `pickEntryDoor(p: Project): { wallId: WallId; opening: Opening } | null` (door with id `entryDoorId`, else — also for a stale id — the first door by wall id order then array order), `entryDoor(p: Project): EntryDoor | null` (from the picked door's wall `Segment`, its `out` normal, `openingX` + width/2 along the wall; convert to floor coordinates: floor y = bbox height of `outline(p.shape)` minus outline y, and the normal's y flips).

- [ ] **Step 1: Write failing tests.**
  `rules.test.ts` (synthetic `Box` and `ctx`, tile 59.8, g 0.3):
  - `no rules gives the baseline`: with `NO_RULES` (and with all rules `on: false`), `x0`/`y0` equal `axisOrigin(...)` per axis exactly as `layoutTiles` computed them before (walls: y0 = `box.minY`), `applied` is `[]`.
  - `doorWall anchors a full tile on the wall line`: for `interiorPositive` true, `(x0 - line)` is a multiple of the pitch; for false, `(x0 + w - line)` is a multiple of the pitch (check with a modulo helper tolerant to EPS); `applied` is `["doorWall"]`; the other axis keeps the baseline; also for `axis: "y"` using `h`; also with `t.rotation = 90` (w/h swapped).
  - `doorWall without entry changes nothing` and `doorWall on a wall surface changes nothing`.
  - `noNarrow`: loop box lengths `100..400` step 7 for both axes; assert the narrowest end piece (via `narrowestPiece`) of the plan is `>= narrowestPiece` of the baseline − EPS, and that whenever the baseline narrowest is `< w/3`, `applied` contains `noNarrow` and the origin changed; when the baseline is fine, `applied` is empty and the origin equals the baseline. On `surface: "wall"` only `x0` may change, `y0 === box.minY`.
  - `order matters only for one axis`: rules `[doorWall, noNarrow]` keeps the door axis from `doorWall` even when `noNarrow` would move it; rules `[noNarrow, doorWall]` lets `noNarrow` take the axis first only if it changes it (assert whichever consistent result by computing both orders and checking that the claimed-first rule wins on the shared axis).
  `entry.test.ts` (project fixtures): for the default L project and for rect/T projects at each rotation 0/90/180/270 with a door on each wall (use `newOpening("door", left)` pushed to `walls[id].openings`): the point `line + 1` (or `line - 1`) on `axis`, `centre` on the other, taken in the `interiorPositive` direction, lies inside `floorRegion(p.shape)` (use the point-in-region helper `count.ts` uses) and the opposite point lies outside; `pickEntryDoor` honours `entryDoorId`, falls back to the first door for `null` and for a stale id, and returns `null` without doors.
- [ ] **Step 2: Run** `npm test -- src/engine/layout/rules.test.ts src/engine/entry.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `narrowestPiece` export in `start.ts`; `rules.ts`: `planOrigins` starts from the baseline (`axisOrigin` per axis, wall y0 = `box.minY` with the y axis pre-claimed), then walks `ctx.rules` in order skipping `on: false`. `doorWall` (floor only, needs `ctx.entry`): sets the perpendicular axis (`entry.axis`) per the spec and claims it. `noNarrow`: for each unclaimed axis (walls: x only) compute the baseline narrowest piece; if `>= size/3 − EPS` do nothing; else try candidates in order tile-centre (`c − size/2`), joint-centre (`c + g/2`), `min` (corner) and take the first with `narrowestPiece >= size/3 − EPS`, otherwise the candidate with the largest `narrowestPiece`; claim and report only if the origin changed. `viewAxis` and `wallsMatchFloor` are ignored for now (Tasks 3 and 7). `entry.ts` per the interface text.
- [ ] **Step 4: Run** the two test files, then `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `git add src/engine/layout/start.ts src/engine/layout/rules.ts src/engine/layout/rules.test.ts src/engine/entry.ts src/engine/entry.test.ts` then `git commit -m "feat(engine): origin cascade with door-wall and no-narrow rules"`.

---

### Task 3: `viewAxis` rule

**Files:**
- Modify: `src/engine/layout/rules.ts`
- Test: `src/engine/layout/rules.test.ts`

**Interfaces:**
- Consumes: `planOrigins`, `EntryDoor`, `PlanCtx` (Task 2).
- Produces: `planOrigins` handles `viewAxis` (floor only, needs `ctx.entry`): on the axis parallel to the door wall (the one that is not `entry.axis`), the origin becomes `entry.centre − size/2` (a tile centred on the line through the door centre), claim it, report `viewAxis`.

- [ ] **Step 1: Write failing tests:** `viewAxis` alone with entry on `axis: "x"` sets `y0` so that `y0 + h/2 === centre` (and `x0` stays baseline); with `axis: "y"` sets `x0 + w/2 === centre`; `[doorWall, viewAxis]` sets both axes and `applied` is `["doorWall", "viewAxis"]`; `[viewAxis, noNarrow]` leaves the claimed axis alone even when it would be narrow; no entry → baseline and empty `applied`.
- [ ] **Step 2: Run** `npm test -- src/engine/layout/rules.test.ts`. Expected: FAIL on the new tests.
- [ ] **Step 3: Implement** the branch in `planOrigins`.
- [ ] **Step 4: Run** the test file and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `git add src/engine/layout/rules.ts src/engine/layout/rules.test.ts` then `git commit -m "feat(engine): centre the grid on the door view axis"`.

---

### Task 4: Wire the plan into layout, results and the 3D scene

**Files:**
- Modify: `src/engine/layout/index.ts`, `src/engine/results.ts`, `src/viz/scene/build.ts`
- Test: `src/engine/results.test.ts`, `src/engine/patterns.test.ts` (existing callers), `src/viz/scene/build.test.ts`; update pinned counts if the default rules legitimately change them.

**Interfaces:**
- Consumes: `planOrigins`, `PlanCtx`, `NO_RULES` (Task 2), `entryDoor` (Task 2), `defaultProject` rules (Task 1).
- Produces (index.ts): `layoutPlan(region: MultiPoly, t: TileSettings, surface: Surface, ctx?: PlanCtx): { tiles: Poly[]; origin: Pt | null; applied: RuleId[] }` — `origin`/`applied` are `null`/`[]` for non-straight patterns; `layoutTiles(region, t, surface, ctx?)` stays and returns `layoutPlan(...).tiles` (default `ctx` = `NO_RULES`, so existing callers are unchanged).
- Produces (results.ts): `SurfaceLayout` gains `origin: Pt | null` and `applied: RuleId[]`. `computeLayout` computes the floor first (ctx: `{ rules: p.layoutRules.floor, entry: entryDoor(p), floor: null, wall: null }`), then walls (ctx: `rules: p.layoutRules.wall`, `entry: null`, `floor`/`wall` left `null` until Task 7). Also `appliedRules(layout: Layout, surface: Surface): RuleId[]` — deduplicated union over the surface's layouts.
- Produces (build.ts): `addReveal(..., uOrigin: number)`; `wallNode` passes `wl?.origin?.[0] ?? 0` at both call sites; the local `axisOrigin(0, seg.length, …)` and its import are removed.

- [ ] **Step 1: Write failing tests:**
  - `results.test.ts`: `old project (rules off) keeps its tiles`: take `defaultProject()`, set `layoutRules: offRules()`, assert `computeLayout(p).floor.tiles` equals the tiles of `layoutTiles(floorRegion(p.shape), p.floorTiles, "floor")` (the pre-change behaviour) and `applied` is `[]`.
  - `default project floor starts at the entry door wall`: with default rules on the default L project, `layout.floor.applied` contains `"doorWall"`; the floor origin on `entryDoor(p).axis` satisfies the anchoring property from Task 2; area results unchanged (`floor.netCm2 === 46564`, `walls.netCm2 === 198929`).
  - `inner wall door (L)`: move the door to a wall that is an inner wall of the L (pick the wall by checking its `line` is not the bbox min/max on that axis) and assert the same anchoring property.
  - `stale entryDoorId` (`"nope"`) gives the same layout as `entryDoorId: null`; project without doors gives `applied` without `doorWall`.
  - `non-straight pattern`: `floorTiles.pattern = "diamond"` gives `origin: null`, `applied: []`.
  - `build.test.ts`: the 3D wall grid origin equals `layout.walls[id].origin[0]` (adapt the existing reveal/grid assertion; if none exists, assert that a wall with a tiled reveal built from a layout whose origin was shifted by moving rules produces different reveal geometry than before — keep it simple, one assertion).
- [ ] **Step 2: Run** `npm test -- src/engine/results.test.ts src/viz/scene/build.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the interfaces above. Reorder `computeLayout` so the floor layout is built before the walls (keep the blocking-issues conditions as they are).
- [ ] **Step 4: Run** `npx tsc --noEmit` and the full `npm test`. If pinned tile counts for `defaultProject()` change only because of the new default rules, update those pins and note it in the commit body; area numbers must be untouched. Expected: PASS.
- [ ] **Step 5: Commit** `git add src/engine/layout/index.ts src/engine/results.ts src/viz/scene/build.ts` plus the touched test files, then `git commit -m "feat(layout): use the rule cascade for straight grids in 2D, 3D and counts"`.

---

### Task 5: "Opcje układania" panel

**Files:**
- Create: `src/ui/LayoutOptions.tsx`
- Modify: `src/ui/TilesStep.tsx`, `src/App.tsx` (pass `layout`), `src/styles.css`
- Test: `src/ui/layoutOptions.test.tsx`

**Interfaces:**
- Consumes: `RuleState`, `RuleId`, `Surface`, `Action` (`setRule`, `moveRule`), `appliedRules` and `Layout` (Task 4), `pickEntryDoor` (Task 2).
- Produces: `LayoutOptions({ surface, rules, straight, hasDoor, applied, dispatch })` where `straight: boolean` (pattern is Prosto), `hasDoor: boolean`, `applied: RuleId[]`. Exports `RULE_LABELS: Record<RuleId, string>` and `APPLIED_TEXT: Record<RuleId, string>` ("od ściany z drzwiami", "bez wąskich pasków", "na osi widoku", "fugi w linii z podłogą"). `TilesStep` props become `{ project, issues, layout, dispatch }`.

Behaviour: a collapsible block (`<details open>`) titled "Opcje układania", one row per rule in list order: ▲ and ▼ buttons (`disabled` at the ends, `aria-label` "Przesuń wyżej: <label>" / "Przesuń niżej: <label>"), a checkbox (`.toggle` style) with the label. Under the list: "Zastosowano: …" with `APPLIED_TEXT` of the applied rules in list order joined by ", " (omitted when none); when `!hasDoor` and the surface is floor, the line "Brak drzwi — zasady o drzwiach pominięte."; on the floor, the door-threshold hint. When `!straight` the whole block is disabled (inputs `disabled`) with the caption "Dotyczy układu Prosto". The "Start" label in `TilesStep` gets the caption under the grid ("używane, gdy żadna zasada nie ma zastosowania") as a `.hint`. The block goes directly under the `grid3` fields.

- [ ] **Step 1: Write failing tests** with `renderToStaticMarkup`: floor render contains the three floor labels in order and not the wall labels; the first row's ▲ is `disabled` and the last row's ▼ is `disabled`; aria-labels present; checked boxes match `on`; `applied: ["doorWall","noNarrow"]` renders "Zastosowano: od ściany z drzwiami, bez wąskich pasków"; `hasDoor: false` on floor renders the no-door line, on wall it does not; `straight: false` renders "Dotyczy układu Prosto" and `disabled` inputs; wall render lists the two wall labels. Also one `TilesStep` render test: the default project shows "Opcje układania" and the Start caption.
- [ ] **Step 2: Run** `npm test -- src/ui/layoutOptions.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the component, wire it in `TilesStep` (`rules = project.layoutRules[surface === "wall" ? "wall" : "floor"]`, `hasDoor = pickEntryDoor(project) !== null`, `applied = appliedRules(layout, surface)`), pass `layout` from `App.tsx`, add minimal CSS reusing the app palette (grout border, 6px radius, 12px `.hint` text, small arrow buttons).
- [ ] **Step 4: Run** `npx tsc --noEmit` and `npm test`. Expected: PASS. Then check in the browser with the preview tools: toggle a rule, move one with ▲▼, watch the "Zastosowano" line and the 2D floor change; switch to Karo and confirm the block is inactive; no console errors.
- [ ] **Step 5: Commit** `git add src/ui/LayoutOptions.tsx src/ui/TilesStep.tsx src/App.tsx src/styles.css src/ui/layoutOptions.test.tsx` then `git commit -m "feat(ui): layout options panel in the tiles step"`.

---

### Task 6: "Drzwi wejściowe" on the door card

**Files:**
- Modify: `src/ui/OpeningCard.tsx`, `src/ui/WallsStep.tsx`
- Test: `src/ui/zone.test.tsx` (keep existing tests passing), new cases in `src/ui/layoutOptions.test.tsx`

**Interfaces:**
- Consumes: `setEntryDoor` action (Task 1), `pickEntryDoor` (Task 2).
- Produces: `OpeningCard` gets optional props `entry?: boolean` and `onEntryChange?(on: boolean): void`; the checkbox "Drzwi wejściowe" renders only for `type === "door"` when `onEntryChange` is given. `WallsStep` passes `entry={project.entryDoorId === o.id}` and `onEntryChange={on => dispatch({ type: "setEntryDoor", id: on ? o.id : null })}` for doors, and renders `<p className="hint">` "Używane jako wejściowe, dopóki nie wskażesz innych drzwi." under the card of the default-picked door when `entryDoorId` does not match any door.

- [ ] **Step 1: Write failing tests:** door card with `onEntryChange` shows the checkbox, checked iff `entry`; window and zone cards never show it; the card without the prop renders as before; `WallsStep` for the default project (door on wall E, `entryDoorId: null`) shows the default-door hint on wall E and an unchecked box; with `entryDoorId: "door-1"` the box is checked and the hint is gone.
- [ ] **Step 2: Run** `npm test -- src/ui/layoutOptions.test.tsx src/ui/zone.test.tsx`. Expected: FAIL on the new tests.
- [ ] **Step 3: Implement** as above; reuse the existing `.toggle` style as in the reveal checkbox.
- [ ] **Step 4: Run** `npx tsc --noEmit` and `npm test`. Expected: PASS. In the browser: tick the box on a second door and see the floor grid move; untick and see it return; delete the door and confirm no error.
- [ ] **Step 5: Commit** `git add src/ui/OpeningCard.tsx src/ui/WallsStep.tsx src/ui/layoutOptions.test.tsx src/ui/zone.test.tsx` then `git commit -m "feat(ui): mark an entry door on the door card"`.

---

### Task 7: `wallsMatchFloor` (last, cuttable)

**Files:**
- Modify: `src/engine/entry.ts`, `src/engine/layout/rules.ts`, `src/engine/results.ts`, `src/ui/LayoutOptions.tsx`
- Test: `src/engine/layout/rules.test.ts`, `src/engine/results.test.ts`, `src/ui/layoutOptions.test.tsx`

**Interfaces:**
- Consumes: `FloorGrid`, `WallLink`, `PlanCtx` (declared in Task 2), floor `SurfaceLayout.origin` (Task 4).
- Produces: `wallLink(p: Project, id: WallId): WallLink | null` in `entry.ts` — the wall's `u = 0` end sits at `start` on the floor `axis` (`"x"` for horizontal walls, `"y"` for vertical), `dir` is `+1`/`−1` in floor coordinates (y up). `computeLayout` passes, for each wall, `floor: { origin: floorLayout.origin, w, h, g }` (from `tileDims(p.floorTiles)`, only when the floor pattern is straight and its origin is non-null) and `wall: wallLink(p, id)`. `planOrigins` handles `wallsMatchFloor` (wall surface, unclaimed x axis, needs `ctx.floor` and `ctx.wall`): the first vertical joint of the wall (a tile start edge) lands on the nearest floor tile-start edge, converted into wall coordinates `u`; claim and report only when `x0` changes. When wall and floor tile pitch differ, only the first joint aligns. In `LayoutOptions`, for the wall surface, a hint under the list "Pełne wyrównanie tylko przy tej samej płytce na ścianach i podłodze." shown when the pitches differ.

- [ ] **Step 1: Write failing tests:** `wallLink` for a horizontal and a vertical wall in a rect room at rotation 0 and 90: converting `u` to floor coordinates with `start + dir*u` for `u = 0` and `u = length` hits the wall's two corners in floor coordinates (compare with `wallSegments` + the y flip). Property test in `rules.test.ts`: with equal wall and floor pitch, every wall tile start edge mapped through `start + dir*u` coincides (mod EPS) with some floor tile start edge `floor.origin[axis] + k*pitch`; with different pitches the first wall joint coincides with the nearest floor one. In `results.test.ts`: on the default project with `wallsMatchFloor` turned on, the same property holds for wall A's tiles against the computed floor tiles, and with the floor pattern diamond the rule changes nothing.
- [ ] **Step 2: Run** `npm test -- src/engine/layout/rules.test.ts src/engine/results.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `wallLink`, the ctx wiring and the rule branch.
- [ ] **Step 4: Run** `npx tsc --noEmit` and `npm test`. Expected: PASS. Browser check on the 3D view: turn the rule on, confirm vertical wall joints line up with floor joints at the wall base.
- [ ] **Step 5: Commit** `git add src/engine/entry.ts src/engine/layout/rules.ts src/engine/results.ts src/ui/LayoutOptions.tsx` plus the touched test files, then `git commit -m "feat(layout): align wall joints with floor joints"`. If this task is cut, remove the rule from `RULES_BY_SURFACE`/`defaultRules` and the labels in a separate commit.

---

### Task 8: Whole-feature verification

**Files:** none (fixes only if something fails).

- [ ] **Step 1: Run** `npx tsc --noEmit` and `npm test`. Expected: clean and all green.
- [ ] **Step 2: Run** `npm run build`. Expected: succeeds.
- [ ] **Step 3: Browser pass** (preview tools, desktop): default project loads; floor "Zastosowano" shows the door-wall rule; reorder rules and see "Zastosowano" and the 2D floor react; rotate the room 90 and confirm the grid still starts at the door wall; delete the only door and see "Brak drzwi — zasady o drzwiach pominięte."; import a JSON saved without `layoutRules` and confirm all boxes are unticked and the tile counts equal the pre-change ones; no console errors. Report anything not checked.
- [ ] **Step 4:** Do not merge or push; hand back with the list of checked and unchecked items.
