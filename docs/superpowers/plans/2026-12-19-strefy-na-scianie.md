# Strefy na ścianie Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dodać trzeci typ otworu, „strefę” (prostokąt na ścianie z płytkami albo bez, z opcjonalną głębokością = wnęka), liczoną w silniku i rysowaną w rzucie ściany i w 3D.

**Architecture:** `Opening.type` dostaje wartość `"zone"` i pole `tiled`. Region płytek ściany powstaje w jednym miejscu (`wallRegion`) jako `(prostokąt do tileHeight, jeśli ściana ma płytki) ∪ (strefy z płytkami) − (drzwi, okna, strefy bez płytek)`; liczenie, SVG i 3D biorą ten sam region. Głębokość strefy używa istniejącego mechanizmu pasów ościeża (`revealTiles`).

**Tech Stack:** TypeScript 7 (strict), React 19, Three.js, polygon-clipping, Vitest 5, Vite 8.

**Spec:** `docs/superpowers/specs/2026-12-19-strefy-na-scianie-design.md` (zatwierdzona). Wcześniejszy projekt: `docs/superpowers/specs/2026-12-19-kalkulator-plytek-design.md`.

## Global Constraints

- Anty-cel: projekt bez stref liczy się **dokładnie** jak dziś. Istniejące testy (m.in. `surfaceReport` dla `defaultProject()`: `wallsNet` 198929, `floor` 46564) muszą przechodzić bez zmiany oczekiwanych wartości.
- `Opening.type` = `"door" | "window" | "zone"`; nowe pole `tiled: boolean` tylko dla `zone`.
- `newOpening("zone", left)`: 90 × 200, `sill` 0, `tiled` true, `revealDepth` 0.
- Ściana z wyłączonym „Kładziemy płytki”, ale ze strefą z płytkami, liczy się tylko ze stref; bez takich stref nadal 0 m².
- Nakładanie jest błędem tylko między elementami, które wycinają (drzwi, okna, strefy bez płytek). Strefa z płytkami może nachodzić na wszystko.
- Teksty interfejsu po polsku, zdania z wielkiej litery: „+ Strefa”, „Płytki w strefie”, „Górna krawędź: X cm”, etykieta w rzucie „strefa”.
- Stary zapis (bez stref) musi się nadal wczytywać bez migracji.
- Commit po każdym zadaniu, ścieżkami (`git add -- <pliki>`), stopka `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Testy: `npx vitest run`, typy: `npx tsc --noEmit`.

## Review Focus

- Strefa z płytkami nachodząca na drzwi lub okno: drzwi wycinają strefę, brak błędu walidacji i brak podwójnego liczenia m².
- Dwie strefy z płytkami nachodzące na siebie: region to suma, m² liczone raz.
- Strefa z płytkami wystająca poza ścianę lub ponad wysokość pomieszczenia: komunikat walidacji, bez wyjątku w silniku i w 3D.
- Ściana bez płytek ze strefą z płytkami: m² tylko ze strefy, rzut ściany nie pokazuje komunikatu „Na tej ścianie nie kładziesz płytek”, w 3D tło ściany pozostaje malowane.
- Strefa z płytkami i głębokością 0 oraz strefa o głębokości > 0 przy `sill` 0 (dół na podłodze): brak pasa „dół”, brak zdegenerowanej geometrii w 3D.

---

### Task 1: Model, fabryka, schemat, reducer

**Files:**
- Modify: `src/engine/types.ts`, `src/engine/openings.ts`, `src/state/schema.ts`
- Test: `src/engine/validate.test.ts` (sekcja `newOpening`), `src/state/state.test.ts`

**Interfaces:**
- Produces: `Opening.type: "door" | "window" | "zone"`; `Opening.tiled?: boolean` (obecne i `true`/`false` dla `zone`, nieobecne dla drzwi i okien); `newOpening("zone", left)`.
- Produces: pomocnik `isCutting(o: Opening): boolean` w `openings.ts`: `true` dla drzwi, okna i strefy z `tiled === false`; `false` dla strefy z płytkami.

- [ ] **Step 1: Testy.** W `validate.test.ts` (`describe("newOpening")`): `newOpening("zone","B")` ma `toMatchObject({ type: "zone", width: 90, height: 200, sill: 0, tiled: true, revealDepth: 0, tiledReveal: true, offset: 0, fromWall: "B" })`. `isCutting` zwraca kolejno `true`, `true`, `false` (strefa z płytkami), `true` (strefa `tiled:false`). W `state.test.ts`: akcja `addOpening` z `openingType: "zone"` dodaje strefę z `tiled: true`; `updateOpening` pozwala zmienić `sill` strefy (dla drzwi nadal wymusza 0); `parseProject` przyjmuje projekt ze strefą, odrzuca strefę bez pola `tiled` (boolean) i wciąż przyjmuje stary zapis bez stref.
- [ ] **Step 2: Uruchom** `npx vitest run src/engine/validate.test.ts src/state/state.test.ts` — oczekiwane FAIL (brak typu `zone`).
- [ ] **Step 3: Implementacja.** `types.ts`: rozszerz `type` i dodaj `tiled?: boolean`. `openings.ts`: gałąź `zone` w `newOpening` i `export function isCutting(o: Opening): boolean`. `schema.ts` (`validOpening`): akceptuj `"zone"`; dla `zone` wymagaj `typeof tiled === "boolean"`, dla pozostałych ignoruj. Reducer nie wymaga zmian poza testem (typ akcji `openingType` bierze `Opening["type"]`; jeśli ma własny typ, rozszerz go).
- [ ] **Step 4: Uruchom** `npx vitest run && npx tsc --noEmit` — oczekiwane PASS, 0 błędów typów (kompilator wskaże miejsca z `type === "door" ? … : …`, napraw je tak, by `zone` zachowywał się jak okno, dopóki późniejsze zadania nie nadadzą mu własnej logiki).
- [ ] **Step 5: Commit** `feat: typ otworu "zone" w modelu i schemacie`.

### Task 2: Silnik — region, raport powierzchni, wyniki

**Files:**
- Modify: `src/engine/geom.ts`, `src/engine/areas.ts`, `src/engine/regions.ts`, `src/engine/results.ts`
- Test: `src/engine/geom.test.ts` (lub istniejący plik testów geom), `src/engine/areas.test.ts`, `src/engine/results.test.ts` (utwórz, jeśli brak)

**Interfaces:**
- Consumes: `isCutting` z Task 1.
- Produces: `union(a: MultiPoly, b: MultiPoly): MultiPoly` w `geom.ts` (przez `polygonClipping.union`).
- Produces: `OpeningCut.type: "door" | "window" | "zone"`.
- Produces: `WallSurface.zones: OpeningCut[]` (strefy z płytkami, przycięte do ściany i wysokości pomieszczenia; `cuts` zawiera tylko elementy wycinające) oraz `WallSurface.hasTiles: boolean` = `tiled || zones.length > 0`. `WallSurface.tiled` nadal oznacza przełącznik ściany.
- Produces: `wallRegion(w: WallSurface): MultiPoly` — jedyne źródło regionu płytek dla liczenia, SVG i 3D.

- [ ] **Step 1: Testy `union`.** Dwa nachodzące prostokąty dają jeden wielobok o polu równym sumie minus część wspólną; pusta lista daje pusty wynik.
- [ ] **Step 2: Testy `surfaceReport`** (pomocnik `rectWith` z `areas.test.ts`, ściana A = 300 cm, `roomHeight` 260):
  - Strefa z płytkami 100 × 200 przy `tileHeight` 120 na ścianie z płytkami: `net` = `300·120 + 100·(200−120)` (obszar nad `tileHeight` dochodzi), bez pasów przy `revealDepth` 0.
  - To samo na ścianie z `tiled:false`: `net` = `100·200`, `hasTiles` true, `tiled` false.
  - Ściana `tiled:false` bez stref: `net` 0, `hasTiles` false (jak dziś).
  - Strefa bez płytek 100 × 200 na ścianie z płytkami do 232: `cuts` ma ją z `type:"zone"`, `net` zmniejsza się o `100·200`.
  - Strefa z płytkami `revealDepth` 10, `sill` 50, `height` 100, górna krawędź < `roomHeight`: pasy `side`×2 (długość 100), `top` (szerokość), `sill` (szerokość, „dół”); `revealArea` = suma pól. Przy `sill` 0 brak pasa „dół”. Przy górnej krawędzi równej `roomHeight` brak pasa „góra”.
  - Drzwi nachodzące na strefę z płytkami: `net` strefy pomniejszone o część wspólną.
  - Dwie nachodzące strefy z płytkami: `net` = pole sumy.
  - Regresja: `surfaceReport(defaultProject())` nadal `wallsNet` 198929 (istniejący test).
- [ ] **Step 3: Testy `computeResults`/`computeLayout`:** ściana `tiled:false` ze strefą z płytkami ma `layout.walls[id]` i wchodzi do liczby płytek i kosztu; strefa z płytkami `revealDepth` > 0 dodaje płytki ościeża do sumy.
- [ ] **Step 4: Uruchom** testy — FAIL.
- [ ] **Step 5: Implementacja.**
  - `areas.ts`, `surfaceReport`: usuń wczesne wyjście dla `!ws.tiled`; zamiast tego `hasTiles`, a kształt raportu dla ściany bez płytek i bez stref pozostaje jak dziś (`net` 0, puste tablice). Dla strefy z płytkami: górna granica = `roomHeight` (nie `tileHeight`), wpis w `zones`. Dla pozostałych elementów logika `hIn` względem `tileHeight` bez zmian. Pasy dla strefy: boki zawsze, góra gdy górna krawędź < `roomHeight`, „dół” (`kind:"sill"`) gdy `sill` > 0; strefa z płytkami używa pasów zawsze (ignoruje `tiledReveal`), strefa bez płytek i okno jak dziś. `net` = pole `wallRegion` + `revealArea`; dla projektów bez stref wynik ma być liczbowo identyczny z dzisiejszym `gross − cuts + revealArea` (test regresji pilnuje zaokrągleń; jeśli różnią się o zaokrąglenie, zostaw starą formułę, gdy `zones` jest puste).
  - `regions.ts`: `wallRegion(w)` = `subtract(union(baza, ...strefy), cuts)`, gdzie baza to `rect(0,0,length,tileHeight)` tylko gdy `w.tiled`.
  - `results.ts`: warunek tworzenia `layout.walls[id]` i filtry `computeResults` zamień z `w.tiled` na `w.hasTiles` (zachowując `tileHeight`/`length` > 0 dla bazy; ściana z samymi strefami nie wymaga `tileHeight` > 0).
  - `listRows`: etykiety „drzwi”/„okno”/„strefa” oraz wiersze „+ strefa”, „− strefa”, „+ ościeże (strefa)” zgodnie z regułą 6 specyfikacji.
- [ ] **Step 6: Uruchom** `npx vitest run && npx tsc --noEmit` — PASS.
- [ ] **Step 7: Commit** `feat: silnik liczy strefy na ścianie`.

### Task 3: Walidacja

**Files:**
- Modify: `src/engine/validate.ts`
- Test: `src/engine/validate.test.ts`

**Interfaces:**
- Consumes: `isCutting`.

- [ ] **Step 1: Testy** (komunikaty: `OUT` „Otwór wychodzi poza ścianę.”, `OVERLAP` „Otwory na tej ścianie nachodzą na siebie.”):
  - Strefa wystająca poza długość ściany daje `OUT`.
  - Strefa, której górna krawędź (`sill + height`) > `roomHeight`, daje komunikat „Strefa wychodzi ponad wysokość pomieszczenia.”.
  - Strefa z płytkami nachodząca na okno, drzwi i drugą strefę z płytkami: brak błędu.
  - Strefa bez płytek nachodząca na okno: `OVERLAP`. Dwa okna nachodzące: nadal `OVERLAP`.
- [ ] **Step 2: Uruchom** testy — FAIL.
- [ ] **Step 3: Implementacja.** W sprawdzeniu nakładania weź pod uwagę tylko pary, w których oba elementy spełniają `isCutting`. Sprawdzenie „poza ścianą” obejmuje wszystkie typy. Dodaj kontrolę górnej krawędzi względem `roomHeight` dla `zone`.
- [ ] **Step 4: Uruchom** `npx vitest run` — PASS.
- [ ] **Step 5: Commit** `feat: walidacja stref`.

### Task 4: Interfejs edycji

**Files:**
- Modify: `src/ui/WallsStep.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/icons.tsx`, `src/ui/WallPicker.tsx`
- Test: istniejące testy UI w `src/ui/` (dodaj przypadki do pliku testów `WallsStep`/`OpeningCard`, jeśli istnieje; w przeciwnym razie utwórz `src/ui/zone.test.tsx` na wzór istniejących testów komponentów)

**Interfaces:**
- Consumes: reducer akcje `addOpening` (z `openingType: "zone"`) i `updateOpening` z Task 1.
- Produces: `ZoneIcon` w `icons.tsx`; przycisk „+ Strefa”.

- [ ] **Step 1: Testy.** Klik „+ Strefa” dodaje kartę o nagłówku „Strefa” z przełącznikiem „Płytki w strefie” zaznaczonym; pola jak okno (w tym „Od podłogi”); podpowiedź „Górna krawędź: X cm” (X = `sill + height`); przy strefie z płytkami przełącznik „Płytki na ościeżu” jest nieaktywny/ukryty, przy strefie bez płytek działa jak dla okna (aktywny dla głębokości > 0). `WallPicker`: ściana z `tiled:false` ale ze strefą z płytkami nie jest rysowana jako wyłączona (linia ciągła).
- [ ] **Step 2: Uruchom** testy — FAIL.
- [ ] **Step 3: Implementacja** zgodnie z sekcją „Interfejs” specyfikacji. Przełącznik „Płytki w strefie” wysyła `updateOpening` z `tiled`. `ZoneIcon` w stylu `DoorIcon`/`WindowIcon` (prostokąt z kreskowaniem siatki).
- [ ] **Step 4: Uruchom** `npx vitest run && npx tsc --noEmit` oraz sprawdź w przeglądarce (`preview_start`): dodanie strefy, przełączenie płytek, głębokość.
- [ ] **Step 5: Commit** `feat: karta strefy i przycisk Strefa`.

### Task 5: Rzut ściany (SVG)

**Files:**
- Modify: `src/viz/WallElevation.tsx`
- Test: `src/viz/WallElevation.test.tsx` (jeśli istnieje; inaczej dodaj prosty test renderu na wzór testów w `src/viz/`)

**Interfaces:**
- Consumes: `WallSurface.zones`, `hasTiles`, `OpeningCut.type`, `layout.walls[id]` z Task 2.

- [ ] **Step 1: Testy.** Ściana `tiled:false` ze strefą z płytkami renderuje płytki strefy i **nie** pokazuje „Na tej ścianie nie kładziesz płytek”; ściana `tiled:false` bez stref nadal pokazuje komunikat. Strefa bez płytek renderuje szary otwór z etykietą „strefa”. Linia „płytki do X cm” jest rysowana tylko gdy `wall.tiled`.
- [ ] **Step 2: Uruchom** testy — FAIL.
- [ ] **Step 3: Implementacja.** Wczesny wyjątek zastąp warunkiem `!wall.hasTiles || !layout`. Tło ściany (`wallColor`) rysuj zawsze, fugę i warstwy płytek z `layout`, otwory z `wall.cuts` (etykieta „strefa” dla `zone`). Region płytek bierz wyłącznie z `layout`/`wallRegion` (bez własnej geometrii).
- [ ] **Step 4: Uruchom** `npx vitest run && npx tsc --noEmit`; w przeglądarce sprawdź prysznic: ściana do 120 cm + strefa do sufitu.
- [ ] **Step 5: Commit** `feat: strefy w rzucie ściany`.

### Task 6: Widok 3D

**Files:**
- Modify: `src/viz/scene/build.ts`
- Test: `src/viz/scene/build.test.ts` (jeśli istnieje; inaczej test liczący obiekty/siatki dla sceny ze strefą — na wzór istniejących testów sceny)

**Interfaces:**
- Consumes: `wallRegion`, `WallSurface.zones`, `hasTiles`, `isCutting`.

- [ ] **Step 1: Testy.** Scena dla ściany `tiled:false` ze strefą z płytkami (głębokość 0) zawiera siatkę płytek i malowane tło ściany; strefa z płytkami i głębokością > 0 dodaje geometrię wnęki (więcej wierzchołków niż wariant z głębokością 0); strefa bez płytek jest otworem jak okno (malowanie bez prostokąta strefy). Brak wyjątku dla strefy z `sill` 0 i dla górnej krawędzi równej wysokości pomieszczenia.
- [ ] **Step 2: Uruchom** testy — FAIL.
- [ ] **Step 3: Implementacja w `wallNode`.**
  - `tiledHere` = `ws.tiled || strefa z płytkami`; linia „tileHeight” w obrysie tylko dla `ws.tiled`.
  - Otwory w `paint`: elementy z `isCutting`, a także strefy z płytkami i `revealDepth` > 0 (wnęka). Strefa z płytkami i głębokością 0 nie wycina malowania (płytki leżą na nim).
  - Płytki: region z `wallRegion`. Dla wnęk rozdziel region: część wewnątrz prostokąta wnęki rysuj na płaszczyźnie cofniętej o `revealDepth` (w głąb ściany), resztę na płaszczyźnie ściany. Fuga dla obu części.
  - Pasy ościeża wnęki przez `addReveal` z `tiled` = true i `d` = `revealDepth`; kolor „za” dla strefy z płytkami to kolor fugi (tylna ścianka jest pokryta płytkami), dla strefy bez płytek `WINDOW_BEYOND`. Wnęka bez tekstury zdjęcia, jak ościeża (decyzja ze specyfikacji).
- [ ] **Step 4: Uruchom** `npx vitest run && npx tsc --noEmit`; w przeglądarce obejrzyj wnękę 3D (głębokość 0 i 10 cm, ściana z płytkami i bez) oraz płynność obrotu.
- [ ] **Step 5: Commit** `feat: strefy i wnęki w widoku 3D`.

---

## Self-review

- **Pokrycie specyfikacji:** model i fabryka (Task 1), reguły 1–7 (Task 2), walidacja (Task 3), interfejs (Task 4), rzut (Task 5), 3D (Task 6), stan i import (Task 1). Anty-cel pilnowany regresją w Task 2.
- **Spójność nazw:** `isCutting`, `union`, `wallRegion`, `WallSurface.zones`, `WallSurface.hasTiles`, `OpeningCut.type` zdefiniowane w Task 1–2 i używane dalej bez zmian.
- **Decyzje własne planu (poza specyfikacją):** pas „dół” tylko dla `sill` > 0, pas „góra” tylko gdy górna krawędź < `roomHeight`; komunikat „Strefa wychodzi ponad wysokość pomieszczenia.”; kolor „za” wnęki = kolor fugi.
