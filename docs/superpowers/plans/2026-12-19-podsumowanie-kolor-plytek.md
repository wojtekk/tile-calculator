# Results summary in the tile colour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The lower results summary ("Walls", "Floor") has a band in the tile colour with readable text and wrapping chips, instead of the square 140 px tile that cuts off text on a narrow screen.

**Architecture:** A new pure module `src/ui/contrast.ts` computes the band style (background = tile colour, text white or black by WCAG contrast). `ResultCards.tsx` renders the band plus a list of chips (`flex-wrap`); the CSS replaces the `.big` and `.facts` rules.

**Tech Stack:** React 19, TypeScript strict, Vitest (UI tests via `renderToStaticMarkup`), CSS in `src/styles.css`.

**Spec:** `docs/superpowers/specs/2026-12-19-podsumowanie-kolor-plytek-design.md`

## Global Constraints

- Band background = `look.tileColor` of the tiles of that surface (`wallTiles.look` for walls, `floorTiles.look` for the floor).
- Text is white or black, depending on the higher WCAG contrast. When neither reaches 4.5:1, add a subtle text shadow.
- The layout does not cut off text at 320 px: nothing with a fixed width, elements wrap.
- No tile photo in the background. No changes to the calculations, the numbers or the save schema. No new dependencies.
- Label texts as today (`To buy`, `Adhesive`, `Grout`, `Net area`, `From the layout`, `Whole / cut`, `reveals`, `From the area (+N %)`, `Method difference`). The tooltip "From the layout + N % for breakage" stays on the piece count.
- The area stays below the scene (`<ResultCards>` in `App.tsx` is not moved).

## Review Focus

- `tileColor` that is not `#rrggbb` (empty, `red`, corrupted save): no exception, text readable on a light background (`#111`).
- Mid grey (for example `#777777`), where neither white nor black gives 4.5:1: the text gets a shadow.
- Card error state (`res.ok === false`): the band still has the tile colour, the messages are visible below it.
- No chemistry (`chem` empty) and `revealTiles === 0`: the Adhesive, Grout and reveals chips are not there.
- Narrow screen 320 px: nothing cut off, no horizontal scrolling (checked in the browser in Task 2).

---

### Task 1: Band style from contrast

**Files:**
- Create: `src/ui/contrast.ts`
- Test: `src/ui/contrast.test.ts`

**Interfaces:**
- Produces: `export function bandStyle(tileColor: string): { background: string; color: "#fff" | "#111"; textShadow?: string }`

- [ ] **Step 1: Write the failing test** in `src/ui/contrast.test.ts` (Vitest, `describe("bandStyle")`):
  - `bandStyle("#E9E1D3")` → `background: "#E9E1D3"`, `color: "#111"`, `textShadow` undefined.
  - `bandStyle("#3B4750")` → `color: "#fff"`, no `textShadow`.
  - `bandStyle("#777777")` → `color: "#fff"` (4.48 against 4.22 for `#111`) and `textShadow` defined.
  - `bandStyle("")`, `bandStyle("red")`, `bandStyle("#12")` do not throw; they give `color: "#111"`, no `textShadow`, and `background` equal to the input.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/ui/contrast.test.ts`
Expected: FAIL (no module `./contrast`).

- [ ] **Step 3: Implement `bandStyle(tileColor: string)` in `src/ui/contrast.ts`**

WCAG 2.x relative luminance from `#rrggbb` (sRGB linearisation), contrast `(L1+0.05)/(L2+0.05)` against white and `#111`. Pick the colour with the higher contrast. `textShadow` (for example `"0 1px 2px rgba(0,0,0,.35)"` for white text, `"0 1px 2px rgba(255,255,255,.5)"` for black text) only when both contrasts are < 4.5. Input not matching `/^#[0-9a-f]{6}$/i` → `color: "#111"`, no shadow.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/ui/contrast.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ui/contrast.ts src/ui/contrast.test.ts
git commit -m "feat(ui): pick readable text color for a tile-colored band"
```

---

### Task 2: Band and chips in ResultCards

**Files:**
- Modify: `src/ui/ResultCards.tsx`, `src/styles.css`
- Test: `src/ui/ResultCards.test.tsx`

**Interfaces:**
- Consumes: `bandStyle` from Task 1. `ResultCards({ project, results })` keeps its signature. `Card` additionally gets `look: Look` (from `wallTiles.look` / `floorTiles.look`).

- [ ] **Step 1: Write the failing tests** in `src/ui/ResultCards.test.tsx` (`renderToStaticMarkup`, result from `computeResults(p, computeLayout(p))`, `defaultProject()`):
  - Walls with `look.tileColor = "#E9E1D3"`, floor with `"#3B4750"`: the HTML contains `background:#E9E1D3;color:#111` and `background:#3B4750;color:#fff`.
  - Contains the labels `To buy`, `Net area`, `From the layout`, `Method difference` and does not contain the class `big`.
  - Project without chemistry (`chem.on = false` in both tiles, check the real condition in `computeResults`): the HTML contains neither `Adhesive` nor `Grout`.
  - Error card (result `{ ok: false, issues: [...] }` supplied by hand for walls): the HTML still contains `background:#E9E1D3` and the message.
  - `revealTiles === 0` in the result: the HTML does not contain `reveals`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/ui/ResultCards.test.tsx`
Expected: FAIL (no `background:#E9E1D3` in the markup).

- [ ] **Step 3: Rewrite `Card` in `src/ui/ResultCards.tsx`**

Card structure: `<div className="res [floor]">` contains `<div className="band" style={bandStyle(look.tileColor)}>` (name on the left; on the right the piece count with `title` and `packsText`, or `—` on error) and a `<ul className="chips">` with `<li className="chip">` (`<span>` label + `<b>` value) for the items in Global Constraints, in the same order as today and with the same conditions (chem, revealTiles > 0). The `warn` messages and the error state go below the chips. Add `look` in both calls in `ResultCards`.

- [ ] **Step 4: Update `src/styles.css`**

Replace the `.big*` rules (around lines 187–207), the `.facts*` rules without `.facts .cost` (209–213) and `.res .facts*` (285–286) with new ones: `.res` as a plain block without the `auto 1fr` grid; `.band` — `display:flex; justify-content:space-between; align-items:baseline; flex-wrap:wrap; gap:4px 12px; padding:10px 20px` (piece count ~22 px, weight 800 like `.num` today); `.chips` — `display:flex; flex-wrap:wrap; gap:6px; list-style:none; margin:0; padding:10px 20px`; `.chip` — a rounded chip, `min-width:0`, wrapping text, value with `font-variant-numeric: tabular-nums`. Keep `.facts .cost` (out of scope), `.res + .res` and the media query at 1000 px. Before removing `.big`/`.facts`, check with `grep -rn "facts\|big" src` that nothing else uses them.

- [ ] **Step 5: Run the tests and the type check**

Run: `npx tsc --noEmit && npm test`
Expected: no errors, all tests PASS.

- [ ] **Step 6: Verify in the browser** (`preview_start`, a server you start yourself, then stop it)
  - Wide screen (~1400 px): two bands side by side, chips on one or two lines.
  - Narrow (`preview_resize` 320 × 700): nothing cut off, no horizontal scrolling (`document.documentElement.scrollWidth <= innerWidth`).
  - Change the wall tile colour to light, dark and mid grey in the Tiles panel: text on the band is readable.
  - No console errors.

- [ ] **Step 7: Commit**

```bash
git add src/ui/ResultCards.tsx src/ui/ResultCards.test.tsx src/styles.css
git commit -m "feat(ui): tile-colored results band with wrapping chips"
```
