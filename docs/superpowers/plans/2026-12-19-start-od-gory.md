# Starting the walls from the top — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Vertical start" field (from the floor / from the top) in the wall tile settings; "from the top" gives whole tiles at the top of the wall and the cut piece at the bottom.

**Architecture:** A new optional field `TileSettings.startV`. `planOrigins` (the only place that determines the grid origin, used by 2D, 3D and the calculation through `layoutPlan`) computes `y0 = box.maxY - h` for walls with `"top"`. The UI adds a dropdown in `TilesStep`, and the help gets one sentence.

**Tech Stack:** TypeScript strict, React 19, Vitest (`npx vitest run <file>`, everything `npm test`), `npx tsc --noEmit`.

**Spec:** `docs/superpowers/specs/2026-12-19-start-od-gory-design.md`

## Global Constraints

- Default "from the floor"; a missing field in a save = "from the floor" (old projects are counted unchanged).
- Applies only to walls in the "Straight" layout. The floor, "Diamond" and "Herringbone" unchanged.
- "Top" = the top edge of the tiles on that wall (`box.maxY` of that wall's region), not the ceiling.
- UI texts in English, names in code in English.
- A commit after each task, by path; the message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- A wall with an overridden tile height (`customHeight`): the "top" is its own height. Test in task 1 (a `box` with `maxY` different from the default).
- A wall lower than one tile: `y0` must be `maxY - h`, with no exception and no empty grid. Test in task 1.
- An old save without `startV` and a value outside the list: the first passes, the second is rejected. Test in task 1.
- The floor with `startV: "top"` set (for example after editing the data by hand): ignored. Test in task 1.
- Changing the field with a layout other than "Straight": the dropdown inactive, the result unchanged. Test in task 2.

---

### Task 1: Model, schema and engine

**Files:**
- Modify: `src/engine/types.ts` (the `TileSettings` interface)
- Modify: `src/state/schema.ts` (`validTiles`)
- Modify: `src/engine/layout/rules.ts` (`planOrigins`)
- Test: `src/engine/layout/rules.test.ts`, `src/state/state.test.ts`

**Interfaces:**
- Produces: `TileSettings.startV?: "floor" | "top"`; `planOrigins` for `surface === "wall"` and `t.startV === "top"` returns `y0 === box.maxY - h`.

- [ ] **Step 0: Dependencies.** There is no `node_modules` in the worktree. Run: `npm ci`. Expected: finishes without error; `npx vitest run src/engine/layout/rules.test.ts` passes before the changes.

- [ ] **Step 1: Engine tests (will fail).** In `rules.test.ts` a new `describe("startV top")` with `box(0, 0, 250, 310)`, `tile({ startV: "top" })`, `h = tileDims(t).h`:
  - wall, `"top"`: `y0` equal to `310 - h`, `x0` as in the base, `applied` empty;
  - wall, `"floor"` and a missing field: `y0 === 0`;
  - wall with `box(0, 40, 250, 150)` (a different tile height): `y0 === 190 - h`;
  - wall lower than a tile `box(0, 0, 250, 20)`: `y0 === 20 - h` (negative, no exception);
  - floor with `startV: "top"`: the result equal to the result without the field;
  - integration through `layoutPlan` (from `./index`): with `"top"` the highest edge of the tiles equals the region's `maxY`, and with a height not divisible by the tile the lowest row is cut.
  Run: `npx vitest run src/engine/layout/rules.test.ts`. Expected: the new tests FAIL (`y0` = 0).

- [ ] **Step 2: Schema tests (will fail).** In `state.test.ts` next to `describe("schema cutMargin")` a new `describe("schema startV")`, the same `load` helper: a missing field → the project is loaded and `wallTiles.startV` is undefined; `"top"` and `"floor"` → kept; `"bottom"` → `null`.
  Run: `npx vitest run src/state/state.test.ts`. Expected: the `"bottom"` test FAILS.

- [ ] **Step 3: Implementation.** `types.ts`: add `startV?: "floor" | "top";` to `TileSettings`. `schema.ts`: in `validTiles` the condition `(t.startV === undefined || t.startV === "floor" || t.startV === "top")`. `rules.ts` in `planOrigins`: the initial `o.y` for a wall is `t.startV === "top" ? box.maxY - h : box.minY` (the floor unchanged); the axis stays claimed (`claimed.y = wall`).

- [ ] **Step 4: Run.** `npx vitest run src/engine src/state` and `npx tsc --noEmit`. Expected: PASS, no type errors.

- [ ] **Step 5: Commit.** `git add src/engine/types.ts src/state/schema.ts src/engine/layout/rules.ts src/engine/layout/rules.test.ts src/state/state.test.ts`, message "Walls: start tiling from the top (engine, schema)".

### Task 2: The field in the tiles panel

**Files:**
- Modify: `src/ui/TilesStep.tsx`
- Test: `src/ui/layoutOptions.test.tsx`

**Interfaces:**
- Consumes: `TileSettings.startV` and the `setTiles` action (`setTiles({ startV })` is valid, `patch` is `Partial<Omit<TileSettings, "chem" | "look">>`).

- [ ] **Step 1: Tests (will fail).** In `layoutOptions.test.tsx` a new `describe("TilesStep: Vertical start")`, rendered as in the existing ones (`renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />)`; the surface is chosen by the existing mechanism used in the neighbouring tests):
  - walls: the HTML contains "Vertical start", the options "from the floor" and "from the top";
  - floor: does not contain "Vertical start";
  - walls with `pattern: "diamond"`: the dropdown has the `disabled` attribute and next to it the text "Applies to the Straight pattern";
  - changing the value dispatches `{ type: "setTiles", surface: "wall", patch: { startV: "top" } }` (use `find` from the file to get the select's `onChange` and call it with `{ target: { value: "top" } }`).
  Run: `npx vitest run src/ui/layoutOptions.test.tsx`. Expected: FAIL.

- [ ] **Step 2: Implementation** in `TilesStep.tsx`: right after the "Start" field (in `grid3`), only when `surface === "wall"`, `<label className="f">Vertical start` with a select `value={t.startV ?? "floor"}`, options "from the floor"/"from the top", `disabled={t.pattern !== "straight"}`, `onChange` → `setTiles({ startV: e.target.value as "floor" | "top" })`. Below the grid, when walls and a pattern other than "Straight": `<p className="hint">Applies to the Straight pattern</p>` (as in `LayoutOptions`).

- [ ] **Step 3: Run.** `npx vitest run src/ui` and `npx tsc --noEmit`. Expected: PASS.

- [ ] **Step 4: Commit.** `git add src/ui/TilesStep.tsx src/ui/layoutOptions.test.tsx`, "Walls: Vertical start field in tile settings".

### Task 3: Help article and verification in the browser

**Files:**
- Modify: `src/ui/help/HelpArticle.tsx`
- Test: `src/ui/help/HelpArticle.test.tsx`

- [ ] **Step 1: Test (will fail).** In the test "renders both sections…" (or a separate one) an assertion: the article text contains "Vertical start".
  Run: `npx vitest run src/ui/help/HelpArticle.test.tsx`. Expected: FAIL.

- [ ] **Step 2: Implementation.** In the `help-options` section, after the "Start." paragraph: `<p><b>Vertical start.</b> Walls only. "From the floor" (default): the first row is whole and the cut piece ends up at the top. "From the top": whole tiles are at the top of the wall, where you see them, and the cut piece is at the bottom, by the floor. The "top" is the top edge of the tiles on that wall, not the ceiling. Straight layout only.</p>`. No new drawing.

- [ ] **Step 3: Full verification.** `npm test` (everything green, so far 362 + the new ones) and `npx tsc --noEmit`.

- [ ] **Step 4: Browser.** `mcp__Claude_Browser__preview_start` (a dev server from the worktree, do not touch the server on 5173). Set "Vertical start: from the top", check in the wall view that the top row is whole and the cut piece is at the bottom; go back to "from the floor" and check the reverse. Stop only the server you started.

- [ ] **Step 5: Commit.** `git add src/ui/help/HelpArticle.tsx src/ui/help/HelpArticle.test.tsx`, "Help: describe Vertical start".
