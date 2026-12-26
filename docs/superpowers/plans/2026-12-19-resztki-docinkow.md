# Offcuts of cut pieces in the "From the layout" method Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the "Straight" layout, cut pieces can come from the offcuts of other tiles of the same surface, with the cutting allowance set in the "Cutting allowance" field.

**Architecture:** A new pure module `src/engine/offcuts.ts` packs the rectangles of cut pieces into tiles (first-fit decreasing, guillotine cuts, a margin for each cut). `surfaceResult` in `results.ts` uses it for the "straight" pattern and computes `layoutSum` from the number of opened tiles. The new field `TileSettings.cutMargin` goes through the defaults, validation, loading a save, the form, the result chip and the help.

**Tech Stack:** TypeScript 7 strict, React 19, Vitest 5 (`renderToStaticMarkup`, jsdom per file).

**Spec:** `docs/superpowers/specs/2026-12-19-resztki-docinkow-design.md`

## Global Constraints

- Only the "Straight" pattern (`pattern === "straight"`); herringbone and diamond: every cut piece = one tile, as today.
- Offcuts are shared only within one surface (all walls together, the floor separately). Reveals unchanged.
- `cutMargin` in cm, default `1`, ≥ 0, finite. A missing field in a save → `1`.
- No 90° rotation. We count conservatively: cut piece = its `bbox`.
- `cut` (the number of cut pieces) unchanged. New result fields: `cutTiles`, `fromOffcuts = cut − cutTiles`.
- `layoutSum = whole + cutTiles + revealTiles`; breakage counted from this sum as today.
- Labels: the field "Cutting allowance (from layout)", unit `cm`; the chip "From offcuts" (grey, only when `fromOffcuts > 0`).
- Commits by path, footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A cut piece whose dimension equals the tile with a floating-point error (59.8 − 1e-9) must not force a cut or a margin in that direction. Test: Task 1 "full width with tolerance".
2. An old saved project without `cutMargin` must load with `1`, not disappear. Test: Task 2 "missing cutMargin → 1".
3. A large margin: the result must not be lower than without offcuts (`cutTiles ≤ cut`, with a huge margin `cutTiles === cut`). Test: Task 2 "margin 100".
4. Herringbone/diamond: the number unchanged from today's. Test: Task 2 "herringbone: cutTiles === cut".
5. The field hidden for herringbone, but the value kept (the form does not zero it). Test: Task 3 "field only for Straight".

---

### Task 1: Packing cut pieces into tiles

**Files:**
- Create: `src/engine/offcuts.ts`
- Test: `src/engine/offcuts.test.ts`

**Interfaces:**
- Produces: `export interface Rect { w: number; h: number }` and `export function tilesForCuts(cuts: Rect[], tile: Rect, margin: number): number` — the number of tiles needed for all cut pieces.

- [ ] **Step 1: Write the tests** (`describe("tilesForCuts")`, tile `{ w: 60, h: 60 }` unless stated otherwise)

```ts
test("no cut pieces → 0", () => expect(tilesForCuts([], T, 1)).toBe(0));
test("two 20×60 strips from one tile", () => expect(tilesForCuts([{ w: 20, h: 60 }, { w: 20, h: 60 }], T, 1)).toBe(1));
test("margin blocks: two 30×60 strips", () => {
  expect(tilesForCuts([{ w: 30, h: 60 }, { w: 30, h: 60 }], T, 1)).toBe(2);
  expect(tilesForCuts([{ w: 30, h: 60 }, { w: 30, h: 60 }], T, 0)).toBe(1);
});
test("no 90° rotation", () => // tile 60×30: after 50×30 a 9×30 is left; 30×9 would fit only rotated
  expect(tilesForCuts([{ w: 50, h: 30 }, { w: 30, h: 9 }], { w: 60, h: 30 }, 1)).toBe(2));
test("cut direction leaves the larger offcut", () => // after 50×35: horizontal → 60×24 and 9×35; vertical → 9×60 and 50×24
  expect(tilesForCuts([{ w: 50, h: 35 }, { w: 55, h: 20 }], T, 1)).toBe(1));
test("full width with tolerance", () => // no cut horizontally; vertically 60−30−1 = 29 is left
  expect(tilesForCuts([{ w: 60 - 1e-9, h: 30 }, { w: 60 - 1e-9, h: 29 }], T, 1)).toBe(1));
test("cut pieces are packed from the largest", () => // input order does not change the result
  expect(tilesForCuts([{ w: 10, h: 10 }, { w: 55, h: 55 }], T, 1)).toBe(tilesForCuts([{ w: 55, h: 55 }, { w: 10, h: 10 }], T, 1)));
```

- [ ] **Step 2: Run** `npx vitest run src/engine/offcuts.test.ts` — Expected: FAIL, no module `./offcuts`.

- [ ] **Step 3: Implement `tilesForCuts`**

Algorithm (spec, "Counting rule"):
- Sort a copy of `cuts` descending by `w*h` (stable sort).
- A list of free rectangles `free: Rect[]` (global for all tiles). For each cut piece find the first `f` with `c.w <= f.w + EPS && c.h <= f.h + EPS` (`EPS = 1e-6`). None → `count++`, `f = { ...tile }`.
- Remove `f` from `free`. Remainders: `rw = c.w >= f.w - EPS ? 0 : f.w - c.w - margin`, `rh = c.h >= f.h - EPS ? 0 : f.h - c.h - margin`.
- Two splits: horizontal `[{ w: f.w, h: rh }, { w: rw, h: c.h }]`, vertical `[{ w: rw, h: f.h }, { w: c.w, h: rh }]`. Pick the one whose larger rectangle (by area) is larger; a tie → horizontal. Add to `free` the rectangles with `w > EPS && h > EPS`.
- Return `count`.

- [ ] **Step 4: Run** `npx vitest run src/engine/offcuts.test.ts` — Expected: 7 passed.

- [ ] **Step 5: Commit**

```bash
git add -- src/engine/offcuts.ts src/engine/offcuts.test.ts
git commit -m "feat(engine): pack cut pieces into tiles with cut margin" -- src/engine/offcuts.ts src/engine/offcuts.test.ts
```

### Task 2: The `cutMargin` field and counting in the result

**Files:**
- Modify: `src/engine/types.ts`, `src/engine/defaults.ts`, `src/engine/validate.ts`, `src/state/schema.ts`, `src/engine/results.ts`
- Modify (fixture): `src/engine/calc.test.ts` (the `SurfaceResult` object around line 62 gets `cutTiles: 0, fromOffcuts: 0`)
- Test: `src/engine/results.test.ts`, `src/engine/validate.test.ts`, `src/state/state.test.ts`

**Interfaces:**
- Consumes: `tilesForCuts`, `Rect` from Task 1.
- Produces: `TileSettings.cutMargin: number`; `SurfaceResult` (the `ok: true` branch) gets `cutTiles: number; fromOffcuts: number`.

- [ ] **Step 1: Write the tests**

`results.test.ts`:
- Fix the existing one: the walls' `layoutSum` = `whole + cutTiles + 3`, the floor's = `whole + cutTiles`.
- `test("straight: cut pieces from offcuts")`: `rect` 250×250 (`dims: { A: 250, B: 250 }`), `layoutRules: offRules()`, floor `grout: 0, a: 60, b: 60, start: "corner"`. Assertions: `cut > 0`, `cutTiles < cut`, `fromOffcuts === cut - cutTiles`, `layoutSum === whole + cutTiles`.
- `test("margin 100: no offcuts")`: the same project with `cutMargin: 100` → `cutTiles === cut`, `fromOffcuts === 0`.
- `test("herringbone: cutTiles === cut")`: default project, floor `pattern: "herringbone"` → `cutTiles === cut`.

`validate.test.ts`: `cutMargin: -1` on the wall tiles → there is an issue `{ scope: "tiles", surface: "wall", field: "cutMargin" }`; `cutMargin: 0` → no such issue.

`state.test.ts` (`parseProject`): a save without `cutMargin` in `wallTiles` and `floorTiles` → the result is not `null`, both values `1`. `cutMargin: -1` → `null`. `cutMargin: 2.5` kept.

`defaultTiles("wall").cutMargin` and `defaultTiles("floor").cutMargin` → `1`.

- [ ] **Step 2: Run** `npx vitest run src/engine src/state` — Expected: FAIL (no `cutTiles`/`cutMargin` fields).

- [ ] **Step 3: Implement**
- `types.ts`: `cutMargin: number` in `TileSettings` (after `breakagePct`).
- `defaults.ts`: `cutMargin: 1` in `defaultTiles`.
- `validate.ts`: like `breakagePct`: `bad("cutMargin", NON_NEGATIVE)`.
- `schema.ts`: `validTiles` accepts a missing field (`t.cutMargin === undefined || nonNeg(t.cutMargin)`); `parseProject` returns `wallTiles`/`floorTiles` with `cutMargin: t.cutMargin ?? 1`.
- `results.ts`, `surfaceResult`: for `t.pattern === "straight"` `cutTiles = tilesForCuts(cuts.map(p => bbox(p.poly) → { w, h }), { w, h } from tileDims(t), t.cutMargin)`; in other patterns `cutTiles = cut`. `layoutSum = whole + cutTiles + reveal`. Return `cutTiles` and `fromOffcuts`.

- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit` — Expected: all tests pass, tsc with no errors.

- [ ] **Step 5: Commit** (by path of all changed files) — `feat(engine): count cut pieces from offcuts in straight layout`.

### Task 3: Form, chip and help

**Files:**
- Modify: `src/ui/TilesStep.tsx`, `src/ui/ResultCards.tsx`, `src/ui/help/HelpArticle.tsx`, `src/ui/help/diagrams.tsx`
- Test: `src/ui/layoutOptions.test.tsx` (the `TilesStep` tests are there), `src/ui/ResultCards.test.tsx`, `src/ui/help/HelpArticle.test.tsx`

**Interfaces:**
- Consumes: `cutMargin`, `fromOffcuts` from Task 2.
- Produces: `export function OffcutDiagram(): JSX.Element` in `diagrams.tsx`.

- [ ] **Step 1: Write the tests**
- `TilesStep`: `test("Cutting allowance field only for Straight")` — with `wallTiles.pattern: "straight"` the HTML contains "Cutting allowance (from layout)"; with `"herringbone"` it does not.
- `ResultCards`: "From offcuts" present when `fromOffcuts > 0` (use the project from Task 2 "straight: cut pieces from offcuts" on the floor); absent with `cutMargin: 100`.
- `HelpArticle`: the number of `svg[role="img"]` = `7`; the text contains "offcut" and "cutting allowance"; it does not contain "Every cut piece uses a whole tile".

- [ ] **Step 2: Run** `npx vitest run src/ui` — Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement**
- `TilesStep.tsx`: key `"cutMargin"` in `num`; in the grid with "For breakage" conditionally (`t.pattern === "straight"`):
  `<label className="f">Cutting allowance (from layout)<NumberField value={t.cutMargin} unit="cm" min={0} invalid={bad("cutMargin")} onChange={num("cutMargin")} /></label>`
  and below the grid (also only for Straight) `<p className="hint">Cutting width and allowance for an uneven edge. When a tile offcut is larger than another cut piece plus this allowance, we reuse it.</p>`
- `ResultCards.tsx`: after "Whole / cut": `{res.fromOffcuts > 0 && <Chip label="From offcuts" muted>{res.fromOffcuts}</Chip>}`.
- `diagrams.tsx`: `OffcutDiagram` in the style of the existing ones (`Svg`, `role="img"`): one tile divided vertically into a left and a right strip, a hatched kerf between them, captions "left wall" / "right wall"; `aria-label="One tile gives two cut pieces: a strip at the left wall and one at the right wall"`.
- `HelpArticle.tsx`: in the "From the layout" caption remove the sentence "Every cut piece uses a whole tile."; after that figure add:
  `<figure><OffcutDiagram /><figcaption><b>Offcuts.</b> A cut piece is cut from a tile. If the leftover is larger than another cut piece plus the cutting allowance, we use it there. Straight layout only; in herringbone and diagonal every cut piece is a separate tile.</figcaption></figure>`

- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit` — Expected: all green. Check in the browser (Vite 5173): the field visible with Straight, the "From offcuts" chip, the drawing in the help without cut-off at 375 px.

- [ ] **Step 5: Commit** (by path) — `feat(ui): cut margin field, offcut chip and help`.
