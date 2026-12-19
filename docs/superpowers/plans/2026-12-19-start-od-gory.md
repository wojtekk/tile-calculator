# Start ścian od góry — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pole „Start w pionie” (od podłogi / od góry) przy płytkach ścian; „od góry” daje pełne płytki u góry ściany i docinek na dole.

**Architecture:** Nowe opcjonalne pole `TileSettings.startV`. `planOrigins` (jedyne miejsce wyznaczające początek siatki, używane przez 2D, 3D i liczenie przez `layoutPlan`) liczy dla ścian `y0 = box.maxY - h` przy `"top"`. UI dodaje listę w `TilesStep`, pomoc dostaje jedno zdanie.

**Tech Stack:** TypeScript strict, React 19, Vitest (`npx vitest run <plik>`, całość `npm test`), `npx tsc --noEmit`.

**Spec:** `docs/superpowers/specs/2026-12-19-start-od-gory-design.md`

## Global Constraints

- Domyślnie „od podłogi”; brak pola w zapisie = „od podłogi” (stare projekty liczą się bez zmian).
- Dotyczy tylko ścian w układzie „Prosto”. Podłoga, „Karo” i „Jodełka” bez zmian.
- „Góra” = górna krawędź płytek na danej ścianie (`box.maxY` regionu tej ściany), nie sufit.
- Teksty w interfejsie po polsku, nazwy w kodzie po angielsku.
- Commit po każdym zadaniu, ścieżkami; wiadomość kończy `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Ściana z nadpisaną wysokością płytek (`customHeight`): „góra” to jej własna wysokość. Test w zadaniu 1 (`box` o `maxY` ≠ domyślnej).
- Ściana niższa niż jedna płytka: `y0` ma być `maxY - h`, bez wyjątku i bez pustej siatki. Test w zadaniu 1.
- Stary zapis bez `startV` oraz wartość spoza listy: pierwszy przechodzi, druga jest odrzucona. Test w zadaniu 1.
- Podłoga z ustawionym `startV: "top"` (np. po zmianie danych ręcznie): ignorowane. Test w zadaniu 1.
- Zmiana pola przy układzie innym niż „Prosto”: lista nieaktywna, wynik bez zmian. Test w zadaniu 2.

---

### Task 1: Model, schema i silnik

**Files:**
- Modify: `src/engine/types.ts` (interfejs `TileSettings`)
- Modify: `src/state/schema.ts` (`validTiles`)
- Modify: `src/engine/layout/rules.ts` (`planOrigins`)
- Test: `src/engine/layout/rules.test.ts`, `src/state/state.test.ts`

**Interfaces:**
- Produces: `TileSettings.startV?: "floor" | "top"`; `planOrigins` dla `surface === "wall"` i `t.startV === "top"` zwraca `y0 === box.maxY - h`.

- [ ] **Step 0: Zależności.** W worktree nie ma `node_modules`. Run: `npm ci`. Expected: kończy się bez błędu; `npx vitest run src/engine/layout/rules.test.ts` przechodzi przed zmianami.

- [ ] **Step 1: Testy silnika (nie przejdą).** W `rules.test.ts` nowy `describe("startV top")` z `box(0, 0, 250, 310)`, `tile({ startV: "top" })`, `h = tileDims(t).h`:
  - ściana, `"top"`: `y0` równe `310 - h`, `x0` jak w bazie, `applied` puste;
  - ściana, `"floor"` oraz brak pola: `y0 === 0`;
  - ściana z `box(0, 40, 250, 150)` (inna wysokość płytek): `y0 === 190 - h`;
  - ściana niższa niż płytka `box(0, 0, 250, 20)`: `y0 === 20 - h` (ujemne, bez wyjątku);
  - podłoga z `startV: "top"`: wynik równy wynikowi bez pola;
  - integracyjnie przez `layoutPlan` (z `./index`): przy `"top"` najwyższy brzeg płytek równa się `maxY` regionu, a przy wysokości niepodzielnej przez płytkę najniższy rząd jest docinany.
  Run: `npx vitest run src/engine/layout/rules.test.ts`. Expected: nowe testy FAIL (`y0` = 0).

- [ ] **Step 2: Testy schema (nie przejdą).** W `state.test.ts` obok `describe("schema cutMargin")` nowy `describe("schema startV")`, ten sam helper `load`: brak pola → projekt wczytany i `wallTiles.startV` niezdefiniowane; `"top"` i `"floor"` → zachowane; `"bottom"` → `null`.
  Run: `npx vitest run src/state/state.test.ts`. Expected: test z `"bottom"` FAIL.

- [ ] **Step 3: Implementacja.** `types.ts`: dodaj `startV?: "floor" | "top";` do `TileSettings`. `schema.ts`: w `validTiles` warunek `(t.startV === undefined || t.startV === "floor" || t.startV === "top")`. `rules.ts` w `planOrigins`: początkowe `o.y` dla ściany to `t.startV === "top" ? box.maxY - h : box.minY` (podłoga bez zmian); oś pozostaje zajęta (`claimed.y = wall`).

- [ ] **Step 4: Run.** `npx vitest run src/engine src/state` oraz `npx tsc --noEmit`. Expected: PASS, brak błędów typów.

- [ ] **Step 5: Commit.** `git add src/engine/types.ts src/state/schema.ts src/engine/layout/rules.ts src/engine/layout/rules.test.ts src/state/state.test.ts`, wiadomość „Walls: start tiling from the top (engine, schema)”.

### Task 2: Pole w panelu płytek

**Files:**
- Modify: `src/ui/TilesStep.tsx`
- Test: `src/ui/layoutOptions.test.tsx`

**Interfaces:**
- Consumes: `TileSettings.startV` i akcja `setTiles` (`setTiles({ startV })` jest poprawna, `patch` to `Partial<Omit<TileSettings, "chem" | "look">>`).

- [ ] **Step 1: Testy (nie przejdą).** W `layoutOptions.test.tsx` nowy `describe("TilesStep: Start w pionie")`, render jak w istniejących (`renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />)`; powierzchnię wybiera istniejący mechanizm użyty w sąsiednich testach):
  - ściany: HTML zawiera „Start w pionie”, opcje „od podłogi” i „od góry”;
  - podłoga: nie zawiera „Start w pionie”;
  - ściany z `pattern: "diamond"`: lista ma atrybut `disabled` i obok tekst „Dotyczy układu Prosto”;
  - zmiana wartości wysyła `{ type: "setTiles", surface: "wall", patch: { startV: "top" } }` (użyj `find` z pliku, by wyciągnąć `onChange` selecta i wywołać go z `{ target: { value: "top" } }`).
  Run: `npx vitest run src/ui/layoutOptions.test.tsx`. Expected: FAIL.

- [ ] **Step 2: Implementacja** w `TilesStep.tsx`: tuż po polu „Start” (w `grid3`), tylko gdy `surface === "wall"`, `<label className="f">Start w pionie` z selectem `value={t.startV ?? "floor"}`, opcje „od podłogi”/„od góry”, `disabled={t.pattern !== "straight"}`, `onChange` → `setTiles({ startV: e.target.value as "floor" | "top" })`. Pod siatką, gdy ściany i wzór inny niż „Prosto”: `<p className="hint">Dotyczy układu Prosto</p>` (jak w `LayoutOptions`).

- [ ] **Step 3: Run.** `npx vitest run src/ui` i `npx tsc --noEmit`. Expected: PASS.

- [ ] **Step 4: Commit.** `git add src/ui/TilesStep.tsx src/ui/layoutOptions.test.tsx`, „Walls: Start w pionie field in tile settings”.

### Task 3: Artykuł pomocy i weryfikacja w przeglądarce

**Files:**
- Modify: `src/ui/help/HelpArticle.tsx`
- Test: `src/ui/help/HelpArticle.test.tsx`

- [ ] **Step 1: Test (nie przejdzie).** W teście „renders both sections…” (lub osobnym) asercja: tekst artykułu zawiera „Start w pionie”.
  Run: `npx vitest run src/ui/help/HelpArticle.test.tsx`. Expected: FAIL.

- [ ] **Step 2: Implementacja.** W sekcji `help-options`, po akapicie „Start.”: `<p><b>Start w pionie.</b> Dotyczy ścian. „Od podłogi” (domyślnie): pierwszy rząd jest cały, docinek wypada u góry. „Od góry”: pełne płytki są u góry ściany, gdzie je widać, a docinek na dole, przy podłodze. „Górą” jest górna krawędź płytek na danej ścianie, nie sufit. Tylko w układzie Prosto.</p>`. Bez nowego rysunku.

- [ ] **Step 3: Pełna weryfikacja.** `npm test` (wszystko zielone, dotąd 362 + nowe) i `npx tsc --noEmit`.

- [ ] **Step 4: Przeglądarka.** `mcp__Claude_Browser__preview_start` (serwer deweloperski z worktree, nie ruszaj serwera na 5173). Ustaw „Start w pionie: od góry”, sprawdź w widoku ściany, że górny rząd jest cały, a docinek jest na dole; wróć do „od podłogi” i sprawdź odwrotność. Zatrzymaj tylko serwer uruchomiony przez siebie.

- [ ] **Step 5: Commit.** `git add src/ui/help/HelpArticle.tsx src/ui/help/HelpArticle.test.tsx`, „Help: describe Start w pionie”.
