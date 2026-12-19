# Resztki docinków w metodzie „Z ułożenia” Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** W układzie „Prosto” docinki mogą pochodzić z resztek innych płytek tej samej powierzchni, z zapasem na cięcie ustawianym w polu „Zapas na cięcie”.

**Architecture:** Nowy czysty moduł `src/engine/offcuts.ts` pakuje prostokąty docinków do płytek (first-fit decreasing, cięcia gilotynowe, margines na każde cięcie). `surfaceResult` w `results.ts` używa go dla wzoru „straight” i liczy `layoutSum` z liczby otwartych płytek. Nowe pole `TileSettings.cutMargin` przechodzi przez domyślne, walidację, wczytywanie zapisu, formularz, plakietkę wyniku i pomoc.

**Tech Stack:** TypeScript 7 strict, React 19, Vitest 5 (`renderToStaticMarkup`, jsdom per plik).

**Spec:** `docs/superpowers/specs/2026-12-19-resztki-docinkow-design.md`

## Global Constraints

- Tylko wzór „Prosto” (`pattern === "straight"`); jodełka i karo: każdy docinek = jedna płytka, jak dziś.
- Resztki dzielimy tylko w obrębie jednej powierzchni (wszystkie ściany razem, podłoga osobno). Ościeża bez zmian.
- `cutMargin` w cm, domyślnie `1`, ≥ 0, skończona. Brak pola w zapisie → `1`.
- Bez obrotu o 90°. Liczymy ostrożnie: docinek = jego `bbox`.
- `cut` (liczba docinków) bez zmian. Nowe pola wyniku: `cutTiles`, `fromOffcuts = cut − cutTiles`.
- `layoutSum = whole + cutTiles + revealTiles`; stłuczki liczone od tej sumy jak dziś.
- Etykiety: pole „Zapas na cięcie (z ułożenia)”, jednostka `cm`; plakietka „Z resztek” (szara, tylko gdy `fromOffcuts > 0`).
- Commity po ścieżkach, stopka `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Docinek o wymiarze równym płytce z błędem zmiennoprzecinkowym (59.8 − 1e-9) — nie może wymuszać cięcia ani marginesu w tym kierunku. Test: Task 1 „pełna szerokość z tolerancją”.
2. Stary zapis projektu bez `cutMargin` — musi się wczytać z `1`, nie zniknąć. Test: Task 2 „brak cutMargin → 1”.
3. Duży margines — wynik nie może być niższy niż bez resztek (`cutTiles ≤ cut`, przy ogromnym marginesie `cutTiles === cut`). Test: Task 2 „margines 100”.
4. Jodełka/karo — liczba bez zmian względem dzisiejszej. Test: Task 2 „jodełka: cutTiles === cut”.
5. Pole ukryte przy jodełce, ale wartość zachowana (formularz jej nie zeruje). Test: Task 3 „pole tylko dla Prosto”.

---

### Task 1: Pakowanie docinków do płytek

**Files:**
- Create: `src/engine/offcuts.ts`
- Test: `src/engine/offcuts.test.ts`

**Interfaces:**
- Produces: `export interface Rect { w: number; h: number }` oraz `export function tilesForCuts(cuts: Rect[], tile: Rect, margin: number): number` — liczba płytek potrzebnych na wszystkie docinki.

- [ ] **Step 1: Napisz testy** (`describe("tilesForCuts")`, tile `{ w: 60, h: 60 }` jeśli nie podano inaczej)

```ts
test("brak docinków → 0", () => expect(tilesForCuts([], T, 1)).toBe(0));
test("dwa paski 20×60 z jednej płytki", () => expect(tilesForCuts([{ w: 20, h: 60 }, { w: 20, h: 60 }], T, 1)).toBe(1));
test("margines blokuje: dwa paski 30×60", () => {
  expect(tilesForCuts([{ w: 30, h: 60 }, { w: 30, h: 60 }], T, 1)).toBe(2);
  expect(tilesForCuts([{ w: 30, h: 60 }, { w: 30, h: 60 }], T, 0)).toBe(1);
});
test("bez obrotu o 90°", () => // płytka 60×30: po 50×30 zostaje 9×30; 30×9 zmieściłby się tylko obrócony
  expect(tilesForCuts([{ w: 50, h: 30 }, { w: 30, h: 9 }], { w: 60, h: 30 }, 1)).toBe(2));
test("kierunek cięcia zostawia większą resztkę", () => // po 50×35: poziomo → 60×24 i 9×35; pionowo → 9×60 i 50×24
  expect(tilesForCuts([{ w: 50, h: 35 }, { w: 55, h: 20 }], T, 1)).toBe(1));
test("pełna szerokość z tolerancją", () => // brak cięcia w poziomie; w pionie zostaje 60−30−1 = 29
  expect(tilesForCuts([{ w: 60 - 1e-9, h: 30 }, { w: 60 - 1e-9, h: 29 }], T, 1)).toBe(1));
test("docinki są pakowane od największego", () => // kolejność wejścia nie zmienia wyniku
  expect(tilesForCuts([{ w: 10, h: 10 }, { w: 55, h: 55 }], T, 1)).toBe(tilesForCuts([{ w: 55, h: 55 }, { w: 10, h: 10 }], T, 1)));
```

- [ ] **Step 2: Uruchom** `npx vitest run src/engine/offcuts.test.ts` — Expected: FAIL, brak modułu `./offcuts`.

- [ ] **Step 3: Zaimplementuj `tilesForCuts`**

Algorytm (spec, „Zasada liczenia”):
- Sortuj kopię `cuts` malejąco po `w*h` (sort stabilny).
- Lista wolnych prostokątów `free: Rect[]` (globalna dla wszystkich płytek). Dla każdego docinku znajdź pierwszy `f` z `c.w <= f.w + EPS && c.h <= f.h + EPS` (`EPS = 1e-6`). Brak → `count++`, `f = { ...tile }`.
- Usuń `f` z `free`. Reszty: `rw = c.w >= f.w - EPS ? 0 : f.w - c.w - margin`, `rh = c.h >= f.h - EPS ? 0 : f.h - c.h - margin`.
- Dwa podziały: poziomy `[{ w: f.w, h: rh }, { w: rw, h: c.h }]`, pionowy `[{ w: rw, h: f.h }, { w: c.w, h: rh }]`. Wybierz ten, którego większy prostokąt (po polu) jest większy; remis → poziomy. Dodaj do `free` prostokąty z `w > EPS && h > EPS`.
- Zwróć `count`.

- [ ] **Step 4: Uruchom** `npx vitest run src/engine/offcuts.test.ts` — Expected: 7 passed.

- [ ] **Step 5: Commit**

```bash
git add -- src/engine/offcuts.ts src/engine/offcuts.test.ts
git commit -m "feat(engine): pack cut pieces into tiles with cut margin" -- src/engine/offcuts.ts src/engine/offcuts.test.ts
```

### Task 2: Pole `cutMargin` i liczenie w wyniku

**Files:**
- Modify: `src/engine/types.ts`, `src/engine/defaults.ts`, `src/engine/validate.ts`, `src/state/schema.ts`, `src/engine/results.ts`
- Modify (fixture): `src/engine/calc.test.ts` (obiekt `SurfaceResult` w linii ~62 dostaje `cutTiles: 0, fromOffcuts: 0`)
- Test: `src/engine/results.test.ts`, `src/engine/validate.test.ts`, `src/state/state.test.ts`

**Interfaces:**
- Consumes: `tilesForCuts`, `Rect` z Task 1.
- Produces: `TileSettings.cutMargin: number`; `SurfaceResult` (gałąź `ok: true`) dostaje `cutTiles: number; fromOffcuts: number`.

- [ ] **Step 1: Napisz testy**

`results.test.ts`:
- Popraw istniejący: `layoutSum` ścian = `whole + cutTiles + 3`, podłogi = `whole + cutTiles`.
- `test("prosto: docinki z resztek")`: `rect` 250×250 (`dims: { A: 250, B: 250 }`), `layoutRules: offRules()`, podłoga `grout: 0, a: 60, b: 60, start: "corner"`. Asercje: `cut > 0`, `cutTiles < cut`, `fromOffcuts === cut - cutTiles`, `layoutSum === whole + cutTiles`.
- `test("margines 100: bez resztek")`: ten sam projekt z `cutMargin: 100` → `cutTiles === cut`, `fromOffcuts === 0`.
- `test("jodełka: cutTiles === cut")`: domyślny projekt, podłoga `pattern: "herringbone"` → `cutTiles === cut`.

`validate.test.ts`: `cutMargin: -1` na płytkach ściennych → jest issue `{ scope: "tiles", surface: "wall", field: "cutMargin" }`; `cutMargin: 0` → brak takiego issue.

`state.test.ts` (`parseProject`): zapis bez `cutMargin` w `wallTiles` i `floorTiles` → wynik nie `null`, obie wartości `1`. `cutMargin: -1` → `null`. `cutMargin: 2.5` zachowane.

`defaultTiles("wall").cutMargin` i `defaultTiles("floor").cutMargin` → `1`.

- [ ] **Step 2: Uruchom** `npx vitest run src/engine src/state` — Expected: FAIL (brak pól `cutTiles`/`cutMargin`).

- [ ] **Step 3: Zaimplementuj**
- `types.ts`: `cutMargin: number` w `TileSettings` (po `breakagePct`).
- `defaults.ts`: `cutMargin: 1` w `defaultTiles`.
- `validate.ts`: jak `breakagePct`: `bad("cutMargin", NON_NEGATIVE)`.
- `schema.ts`: `validTiles` przyjmuje brak pola (`t.cutMargin === undefined || nonNeg(t.cutMargin)`); `parseProject` zwraca `wallTiles`/`floorTiles` z `cutMargin: t.cutMargin ?? 1`.
- `results.ts`, `surfaceResult`: dla `t.pattern === "straight"` `cutTiles = tilesForCuts(cuts.map(p => bbox(p.poly) → { w, h }), { w, h } z tileDims(t), t.cutMargin)`; w innych wzorach `cutTiles = cut`. `layoutSum = whole + cutTiles + reveal`. Zwróć `cutTiles` i `fromOffcuts`.

- [ ] **Step 4: Uruchom** `npm test` i `npx tsc --noEmit` — Expected: wszystkie testy przechodzą, tsc bez błędów.

- [ ] **Step 5: Commit** (po ścieżkach wszystkich zmienionych plików) — `feat(engine): count cut pieces from offcuts in straight layout`.

### Task 3: Formularz, plakietka i pomoc

**Files:**
- Modify: `src/ui/TilesStep.tsx`, `src/ui/ResultCards.tsx`, `src/ui/help/HelpArticle.tsx`, `src/ui/help/diagrams.tsx`
- Test: `src/ui/layoutOptions.test.tsx` (tam są testy `TilesStep`), `src/ui/ResultCards.test.tsx`, `src/ui/help/HelpArticle.test.tsx`

**Interfaces:**
- Consumes: `cutMargin`, `fromOffcuts` z Task 2.
- Produces: `export function OffcutDiagram(): JSX.Element` w `diagrams.tsx`.

- [ ] **Step 1: Napisz testy**
- `TilesStep`: `test("pole Zapas na cięcie tylko dla Prosto")` — przy `wallTiles.pattern: "straight"` HTML zawiera „Zapas na cięcie (z ułożenia)”; przy `"herringbone"` nie zawiera.
- `ResultCards`: „Z resztek” obecne, gdy `fromOffcuts > 0` (użyj projektu z Task 2 „prosto: docinki z resztek” na podłodze); nieobecne przy `cutMargin: 100`.
- `HelpArticle`: liczba `svg[role="img"]` = `7`; tekst zawiera „resztka” i „zapas na cięcie”; nie zawiera „Każda docięta zużywa całą płytkę”.

- [ ] **Step 2: Uruchom** `npx vitest run src/ui` — Expected: FAIL na nowych asercjach.

- [ ] **Step 3: Zaimplementuj**
- `TilesStep.tsx`: klucz `"cutMargin"` w `num`; w siatce z „Na stłuczki” warunkowo (`t.pattern === "straight"`):
  `<label className="f">Zapas na cięcie (z ułożenia)<NumberField value={t.cutMargin} unit="cm" min={0} invalid={bad("cutMargin")} onChange={num("cutMargin")} /></label>`
  oraz pod siatką (też tylko dla Prosto) `<p className="hint">Szerokość cięcia i zapas na nierówną krawędź. Gdy resztka płytki jest większa niż inny docinek plus ten zapas, liczymy ją ponownie.</p>`
- `ResultCards.tsx`: po „Całe / docinane”: `{res.fromOffcuts > 0 && <Chip label="Z resztek" muted>{res.fromOffcuts}</Chip>}`.
- `diagrams.tsx`: `OffcutDiagram` w stylu istniejących (`Svg`, `role="img"`): jedna płytka podzielona pionowo na pasek lewy i prawy, kreskowany rzaz między nimi, podpisy „lewa ściana” / „prawa ściana”; `aria-label="Jedna płytka daje dwa docinki: pasek przy lewej i przy prawej ścianie"`.
- `HelpArticle.tsx`: w podpisie „Z ułożenia” usuń zdanie „Każda docięta zużywa całą płytkę.”; po tej figurze dodaj:
  `<figure><OffcutDiagram /><figcaption><b>Resztki.</b> Docinek tniemy z płytki. Jeśli zostanie resztka większa niż inny docinek plus zapas na cięcie, kładziemy ją tam. Tylko w układzie Prosto; w jodełce i karo każdy docinek to osobna płytka.</figcaption></figure>`

- [ ] **Step 4: Uruchom** `npm test` i `npx tsc --noEmit` — Expected: wszystko zielone. Sprawdź w przeglądarce (Vite 5173): pole widoczne przy Prosto, plakietka „Z resztek”, rysunek w pomocy bez ucinania na 375 px.

- [ ] **Step 5: Commit** (po ścieżkach) — `feat(ui): cut margin field, offcut chip and help`.
