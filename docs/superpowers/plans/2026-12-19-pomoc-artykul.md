# Help: an article on laying and counting tiles — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three "?" icons (header, "Layout options" panel, results) open a window with a short article about the counting methods and the layout options, with SVG drawings.

**Architecture:** The "open / which part" state lives in `App`; the icons get it through a React context (`useHelp().open(section)`), so no props need to be passed through `Header`, `TilesStep`, `LayoutOptions`, `ResultCards`. Outside the provider the context is an empty function, so the existing component tests work unchanged. The window is a new `HelpArticle` in the style of the existing `.modal`; the drawings are small SVG components.

**Tech Stack:** React 19, TS strict, Vitest 5 (jsdom per file: `// @vitest-environment jsdom`), `react-dom/client` + `act` as in `layoutOptionsFocus.test.tsx`.

**Spec:** `docs/superpowers/specs/2026-12-19-pomoc-artykul-design.md`

## Global Constraints

- UI and content language: English, short sentences, plain language.
- Article part: `type HelpSection = "top" | "options" | "results"`; header → `"top"`, panel → `"options"`, results → `"results"`.
- Closing: the "Close" button, Esc, a click on the backdrop; focus returns to the element it was opened from.
- The help state does not go into the project or into the save.
- No image files: the drawings are SVG in code, `role="img"` with `aria-label`.
- Option names in the article = `RULE_LABELS` from `src/ui/LayoutOptions.tsx` (the same texts as in the panel).
- No changes to the calculations (`src/engine`).
- Commits by path, with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A click on "?" inside `<summary>` must not collapse the "Layout options" panel (test: the `click` event has `defaultPrevented`).
2. Esc closes only the open window, and the listener goes away after closing (no leak, no closing other windows).
3. `scrollIntoView` does not exist in jsdom or in old browsers: no exception.
4. Components with the icon rendered without a provider (old tests) do not crash.
5. Narrow screen: the drawings have `width:100%`, the window scrolls; no horizontal scrolling.

---

### Task 1: Article window, drawings and the "?" button

**Files:**
- Create: `src/ui/help/HelpContext.tsx`
- Create: `src/ui/help/diagrams.tsx`
- Create: `src/ui/help/HelpArticle.tsx`
- Create: `src/ui/help/HelpArticle.test.tsx`
- Modify: `src/styles.css` (`.help-*`, `.help-btn` rules)

**Interfaces:**
- Produces (`HelpContext.tsx`):
  - `export type HelpSection = "top" | "options" | "results";`
  - `export const HelpContext: React.Context<{ open(section: HelpSection): void }>` with the default value `{ open: () => {} }`.
  - `export function HelpButton({ section, label }: { section: HelpSection; label: string }): JSX.Element` — `<button type="button" className="help-btn" aria-label={label}>?</button>`; `onClick` does `e.preventDefault(); e.stopPropagation(); open(section)`.
- Produces (`HelpArticle.tsx`): `export function HelpArticle({ section, onClose }: { section: HelpSection; onClose(): void }): JSX.Element`.
  - `role="dialog" aria-modal="true" aria-label="Help: tile layout and counting"` inside `.modal-backdrop`; a `Close` button.
  - Parts with an `id`: `help-methods` (methods and differences), `help-options` (layout options). `"top"` scrolls to the top, `"results"` to `help-methods`, `"options"` to `help-options`.
- Produces (`diagrams.tsx`): components without props: `AreaDiagram`, `LayoutDiagram`, `DoorWallDiagram`, `ViewAxisDiagram`, `NoNarrowDiagram`, `WallsMatchFloorDiagram`. Each returns `<svg viewBox=… role="img" aria-label=…>`; the `aria-label` describes the rule in one sentence.

- [ ] **Step 1: Write the tests (RED)** in `HelpArticle.test.tsx` (`// @vitest-environment jsdom`, harness as in `layoutOptionsFocus.test.tsx`). Tests:
  - `renders the parts and the option labels from the panel`: `document.body.textContent` contains every `RULE_LABELS` value and the texts "From the area" and "From the layout"; `#help-methods` and `#help-options` are in the DOM; each of the 6 drawings has `role="img"`.
  - `Close, Esc and the backdrop call onClose`: three separate `act` calls (click the "Close" button, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))`, click on the `.modal-backdrop` itself), `onClose` called once each; a click on `.modal` does not call it.
  - `Esc after unmounting does not call onClose` (listener removed).
  - `focus: goes to "Close" on opening and returns to the calling element after unmounting`.
  - `scrollIntoView missing in the environment: no exception` (jsdom does not have it; rendering with `section="options"` does not throw).
  - `HelpButton: a click calls open(section) and has defaultPrevented` (provider with `vi.fn()`, `button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))`).
  - `HelpButton without a provider: a click does not throw`.

- [ ] **Step 2: Run the tests, make sure they fail**

Run: `npx vitest run src/ui/help/HelpArticle.test.tsx`
Expected: FAIL (no modules).

- [ ] **Step 3: Implement `HelpContext.tsx`, `diagrams.tsx`, `HelpArticle.tsx` and the styles.**
  - Content as in the spec, "Content" part: (1) Two counting methods — two short paragraphs + `AreaDiagram` (an area divided into equal tiles) and `LayoutDiagram` (a layout with the cut pieces at the edge marked by hatching); (2) Why the results differ and which number is "To buy" (from the layout + breakage); (3) Layout options: heading `RULE_LABELS[id]` + one or two sentences + a drawing, in the order from the panel; at the end a sentence about "Start" and about the options working only in the Straight layout, with a higher one taking precedence.
  - Drawings: a plan view, colours from existing variables/palette (`#CDD2D1` grout, `#fff` tile, `#1E3A9E` accent as in `icons.tsx`), cut pieces hatched; fixed `viewBox`, CSS `width:100%; height:auto`.
  - Focus: `useEffect` remembers `document.activeElement`, sets focus on "Close", restores it in the cleanup; a `keydown` Esc listener on `document` with cleanup; scrolling: `document.getElementById(...)?.scrollIntoView?.()`.
  - CSS: `.help-btn` (round ~20 px, `border:1px solid var(--grout)`, background `var(--tile)`, `color:var(--pencil)`, `:focus-visible` like `.arrows button`), `.help-article` (headings, `figure` with `figcaption`), `svg { max-width:100%; }`; narrow window: `.modal.help-article { max-width:min(640px,100%) }`.

- [ ] **Step 4: Run the tests and `npx tsc --noEmit`**

Run: `npx vitest run src/ui/help/HelpArticle.test.tsx && npx tsc --noEmit`
Expected: all PASS, tsc with no errors.

- [ ] **Step 5: Commit**

```bash
git add src/ui/help src/styles.css
git commit -m "feat(ui): help article dialog with diagrams and help button"
```

---

### Task 2: Wiring the three icons and the state in App

**Files:**
- Modify: `src/App.tsx` (`help` state, provider, window render)
- Modify: `src/ui/Header.tsx` (icon next to the title)
- Modify: `src/ui/LayoutOptions.tsx` (icon in `<summary>` after the text "Layout options")
- Modify: `src/ui/ResultCards.tsx` (icon in the "Method difference" chip)
- Test: `src/ui/help/helpWiring.test.tsx`

**Interfaces:**
- Consumes (Task 1): `HelpContext`, `HelpButton`, `HelpSection`, `HelpArticle`.
- Produces: no new exports. `App` holds `const [help, setHelp] = useState<HelpSection | null>(null)`; `HelpContext.Provider value={{ open: setHelp }}` wraps `<div className="app">`; `{help && <HelpArticle section={help} onClose={() => setHelp(null)} />}`.

- [ ] **Step 1: Write the tests (RED)** in `helpWiring.test.tsx` (`// @vitest-environment jsdom`):
  - `App: the header icon opens the article; Close closes it` (render `<App />`, click `button[aria-label="Help: how we count tiles"]`, there is a `role="dialog"`, after "Close" there is no dialog).
  - `the icon next to Layout options opens the "options" part and does not collapse the panel`: after the click `details.layout-options` still has the `open` attribute, and a dialog exists; `#help-options` is in the DOM.
  - `the icon next to the results (Method difference) opens the window`: `button[aria-label="Help: difference between the methods"]` in `.results`.
  - `components without a provider render` (`renderToStaticMarkup(<LayoutOptions …/>)` and `<ResultCards …/>` do not throw; the existing tests still pass).
  Button labels (exactly): header `Help: how we count tiles`, panel `Help: layout options`, results `Help: difference between the methods`.

- [ ] **Step 2: Run the tests, make sure they fail**

Run: `npx vitest run src/ui/help/helpWiring.test.tsx`
Expected: FAIL (no icons).

- [ ] **Step 3: Wire up the icons and the state** according to Interfaces. In `Header` the icon for section `"top"` goes in `.brand` after the `<h1>`; in `LayoutOptions` inside `<summary>`; in `ResultCards` as a child of the `Method difference` chip (after the value). Do not change existing texts or the chip order.

- [ ] **Step 4: Full tests and types**

Run: `npx tsc --noEmit && npm test`
Expected: tsc clean, all tests PASS (the existing 332 + the new ones).

- [ ] **Step 5: Check in the browser** (`app` from `.claude/launch.json`): three icons visible; "?" next to the panel does not collapse it; the window scrolls to the right part; no horizontal scrolling on a narrow screen. Stop only your own server.

- [ ] **Step 6: Commit**

```bash
git add src/App.tsx src/ui/Header.tsx src/ui/LayoutOptions.tsx src/ui/ResultCards.tsx src/ui/help/helpWiring.test.tsx
git commit -m "feat(ui): open the help article from header, layout options and results"
```
