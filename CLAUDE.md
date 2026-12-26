# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Tile Planner ("planner płytek"): a local, serverless browser app that calculates tiles, adhesive, grout and cost for the walls and floor of a rectangular, L- or T-shaped room, with 2D plans and a Three.js 3D view. Stack: Vite, React 19, TypeScript (strict), Three.js, i18next, polygon-clipping, Vitest. See `README.md` for user-facing behaviour.

## Commands

```bash
npm install                                  # no node_modules in a fresh worktree
npm run dev                                  # Vite dev server
npm test                                     # all tests (vitest run)
npx vitest run src/engine/count.test.ts      # one file
npx vitest run -t "default language"         # tests matching a name
npx tsc --noEmit                             # type check (there is no linter)
npm run build                                # tsc --noEmit + vite build -> dist/
```

`vite.config.ts` excludes `.claude/**` from Vitest, so tests in other worktrees under `.claude/worktrees/` are not picked up.

## Architecture

Data flows one way: `Project` (state) → `computeLayout` → `computeResults` → UI.

- **`src/engine/`**: pure TypeScript, no React, i18next or Three.js imports. Keep it that way.
  - `types.ts` defines `Project` and its parts. Lengths are in centimetres (areas in cm², e.g. `netCm2`); conversion to m² happens at the edges.
  - `shape.ts` turns `shape.kind` (rect/L/T) into an outline and wall segments with `WallId`s. `regions.ts` builds the tileable polygon of each wall and the floor (openings, zones and reveals cut out via `polygon-clipping`).
  - `layout/` places tiles per pattern (`straight`, `diamond`, `herringbone`). `layout/rules.ts` and `entry.ts` align the start point to walls and the entry door. `count.ts` clips tiles to the region and counts whole/cut pieces; `offcuts.ts` reuses cut-offs; `chem.ts` and `cost.ts` compute adhesive, grout and money.
  - `validate.ts` returns `Issue`s scoped to `shape`, `wall` or `tiles`; a surface with blocking issues gets no layout (`results.ts`).
  - The engine never produces display text. Errors and warnings are `Msg = { key, params? }` (i18n keys), translated only in the UI.
- **`src/state/`**: `useProject` holds the project in a `useReducer` (`reducer.ts`), memoises layout and results, and autosaves to `localStorage` key `planner-plytek/project` (`storage.ts`). `schema.ts` validates and normalises any loaded or imported project (`version: 1`); every new `Project` field needs a matching check there, usually optional for old saves. Photos must be `data:image/...` URLs only, never remote URLs.
- **`src/ui/`**: form steps (`RoomStep`, `SurfaceStep`, `WallsStep`, `TilesStep`, ...), result cards, cost and list views, settings menu, and help articles (`ui/help/`). `App.tsx` wires them together.
- **`src/viz/`**: SVG floor plan and wall elevations, and the Three.js scene (`Scene3D.tsx`, built in `scene/build.ts`). jsdom has no WebGL, so a test that renders the whole `App` must mock `Scene3D` (see `noPolishInEn.test.tsx`).

## i18n

- Translations live in `public/locales/pl.js` and `en.js`, not under `src/`. They are plain scripts that fill `window.PLANNER_LOCALES` and are loaded by `<script>` tags in `index.html` before the app bundle, so translators can edit them in a built `dist/` without rebuilding. A new key must be added to every locale file.
- English is the default and fallback language. Only a language picked in Settings (`localStorage` key `planner-plytek/lang`) overrides it; the browser language is ignored. Currency, however, is still picked from the browser language for a new project (`detectCurrency`).
- `src/test/setup.ts` loads the locale files, forces Polish before every test, and fails any test that hits a key missing in every language (call `allowMissingKeys()` for intentional cases). So test assertions are written against Polish strings; English is covered by the `*TextsEn.test.tsx` and `noPolishInEn.test.tsx` tests.
- `locales.test.ts` checks that every language has the same keys, `{{variables}}` and `<b>` tags as Polish. Plurals use `_one`/`_few`/`_many`/`_other`.

## Build constraint: must run from `file://`

`dist/index.html` has to work when opened by double-click. `build/fileProtocol.ts` strips `type="module"` and `crossorigin` and moves the app script (built as a single IIFE, no code splitting, one CSS file) after the locale scripts. `tests/dist.test.ts` runs a real Vite build to guard this. Do not introduce dynamic imports, ES-module-only output or fetches of local files.

## Docs

Design specs and implementation plans for past features are in `docs/superpowers/specs/` and `docs/superpowers/plans/` (English content, Polish file names). Read the relevant spec before changing a feature it covers.
