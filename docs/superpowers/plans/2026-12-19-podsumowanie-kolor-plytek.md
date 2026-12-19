# Podsumowanie płytek w kolorze płytek Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dolne podsumowanie wyników („Ściany", „Podłoga") ma kolorowy pasek w kolorze płytek z czytelnym tekstem i zawijane plakietki zamiast kwadratowego kafla 140 px, który ucina tekst na wąskim ekranie.

**Architecture:** Nowy czysty moduł `src/ui/contrast.ts` wylicza styl paska (tło = kolor płytek, tekst biały lub czarny wg kontrastu WCAG). `ResultCards.tsx` renderuje pasek plus listę plakietek (`flex-wrap`); CSS zastępuje reguły `.big` i `.facts`.

**Tech Stack:** React 19, TypeScript strict, Vitest (testy UI przez `renderToStaticMarkup`), CSS w `src/styles.css`.

**Spec:** `docs/superpowers/specs/2026-12-19-podsumowanie-kolor-plytek-design.md`

## Global Constraints

- Tło paska = `look.tileColor` płytek tej powierzchni (`wallTiles.look` dla ścian, `floorTiles.look` dla podłogi).
- Tekst biały albo czarny, zależnie od wyższego kontrastu WCAG. Gdy żaden nie osiąga 4,5:1, dodać subtelny cień tekstu.
- Układ nie ucina tekstu przy 320 px: nic ze stałą szerokością, elementy zawijają się.
- Bez zdjęcia płytki w tle. Bez zmian w obliczeniach, w liczbach i w schemacie zapisu. Bez nowych zależności.
- Teksty etykiet jak dziś (`Do kupienia`, `Klej`, `Fuga`, `Powierzchnia netto`, `Z ułożenia`, `całe / docinane`, `ościeża`, `Z powierzchni (+N %)`, `Różnica metod`). Tooltip „Z ułożenia + N % na stłuczki" zostaje na liczbie sztuk.
- Obszar zostaje pod sceną (`<ResultCards>` w `App.tsx` bez przenoszenia).

## Review Focus

- `tileColor` spoza `#rrggbb` (pusty, `red`, uszkodzony zapis): nie wyjątek, tekst czytelny na jasnym tle (`#111`).
- Środkowa szarość (np. `#777777`), na której ani biel, ani czerń nie dają 4,5:1: tekst dostaje cień.
- Stan błędu karty (`res.ok === false`): pasek nadal ma kolor płytek, komunikaty widoczne pod nim.
- Brak chemii (`chem` puste) i `revealTiles === 0`: plakietek Klej, Fuga, ościeża nie ma.
- Wąski ekran 320 px: nic nie ucięte, brak poziomego przewijania (sprawdzenie w przeglądarce w Task 2).

---

### Task 1: Styl paska z kontrastu

**Files:**
- Create: `src/ui/contrast.ts`
- Test: `src/ui/contrast.test.ts`

**Interfaces:**
- Produces: `export function bandStyle(tileColor: string): { background: string; color: "#fff" | "#111"; textShadow?: string }`

- [ ] **Step 1: Write the failing test** w `src/ui/contrast.test.ts` (Vitest, `describe("bandStyle")`):
  - `bandStyle("#E9E1D3")` → `background: "#E9E1D3"`, `color: "#111"`, `textShadow` niezdefiniowany.
  - `bandStyle("#3B4750")` → `color: "#fff"`, bez `textShadow`.
  - `bandStyle("#777777")` → `color: "#fff"` (4,48 wobec 4,22 dla `#111`) i `textShadow` zdefiniowany.
  - `bandStyle("")`, `bandStyle("red")`, `bandStyle("#12")` nie rzucają; dają `color: "#111"`, bez `textShadow`, `background` równe wejściu.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/ui/contrast.test.ts`
Expected: FAIL (brak modułu `./contrast`).

- [ ] **Step 3: Implement `bandStyle(tileColor: string)` in `src/ui/contrast.ts`**

Luminancja względna WCAG 2.x z `#rrggbb` (linearyzacja sRGB), kontrast `(L1+0,05)/(L2+0,05)` względem bieli i `#111`. Wybierz kolor o wyższym kontraście. `textShadow` (np. `"0 1px 2px rgba(0,0,0,.35)"` dla białego tekstu, `"0 1px 2px rgba(255,255,255,.5)"` dla czarnego) tylko gdy oba kontrasty < 4,5. Wejście niepasujące do `/^#[0-9a-f]{6}$/i` → `color: "#111"`, bez cienia.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/ui/contrast.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ui/contrast.ts src/ui/contrast.test.ts
git commit -m "feat(ui): pick readable text color for a tile-colored band"
```

---

### Task 2: Pasek i plakietki w ResultCards

**Files:**
- Modify: `src/ui/ResultCards.tsx`, `src/styles.css`
- Test: `src/ui/ResultCards.test.tsx`

**Interfaces:**
- Consumes: `bandStyle` z Task 1. `ResultCards({ project, results })` zachowuje sygnaturę. `Card` dostaje dodatkowo `look: Look` (z `wallTiles.look` / `floorTiles.look`).

- [ ] **Step 1: Write the failing tests** w `src/ui/ResultCards.test.tsx` (`renderToStaticMarkup`, wynik z `computeResults(p, computeLayout(p))`, `defaultProject()`):
  - Ściany z `look.tileColor = "#E9E1D3"`, podłoga z `"#3B4750"`: HTML zawiera `background:#E9E1D3;color:#111` i `background:#3B4750;color:#fff`.
  - Zawiera etykiety `Do kupienia`, `Powierzchnia netto`, `Z ułożenia`, `Różnica metod` i nie zawiera klasy `big`.
  - Projekt bez chemii (`chem.on = false` w obu płytkach, sprawdź realny warunek w `computeResults`): HTML nie zawiera `Klej` ani `Fuga`.
  - Karta błędu (wynik `{ ok: false, issues: [...] }` podany ręcznie dla ścian): HTML nadal zawiera `background:#E9E1D3` i komunikat.
  - `revealTiles === 0` w wyniku: HTML nie zawiera `ościeża`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/ui/ResultCards.test.tsx`
Expected: FAIL (brak `background:#E9E1D3` w markupie).

- [ ] **Step 3: Rewrite `Card` in `src/ui/ResultCards.tsx`**

Struktura karty: `<div className="res [floor]">` zawiera `<div className="band" style={bandStyle(look.tileColor)}>` (nazwa po lewej; po prawej liczba sztuk z `title` i `packsText` lub `—` przy błędzie) oraz `<ul className="chips">` z `<li className="chip">` (`<span>` etykieta + `<b>` wartość) dla pozycji z Global Constraints, w tej samej kolejności co dziś i z tymi samymi warunkami (chem, revealTiles > 0). Komunikaty `warn` i stan błędu pod plakietkami. Dodaj `look` w obu wywołaniach w `ResultCards`.

- [ ] **Step 4: Update `src/styles.css`**

Zastąp reguły `.big*` (okolice linii 187–207), `.facts*` bez `.facts .cost` (209–213) i `.res .facts*` (285–286) nowymi: `.res` jako zwykły blok bez siatki `auto 1fr`; `.band` — `display:flex; justify-content:space-between; align-items:baseline; flex-wrap:wrap; gap:4px 12px; padding:10px 20px` (liczba sztuk ~22 px, waga 800 jak `.num` dziś); `.chips` — `display:flex; flex-wrap:wrap; gap:6px; list-style:none; margin:0; padding:10px 20px`; `.chip` — zaokrąglona plakietka, `min-width:0`, tekst zawijany, wartość `font-variant-numeric: tabular-nums`. Zostaw `.facts .cost` (poza zakresem), `.res + .res` i media query na 1000 px. Przed usunięciem `.big`/`.facts` sprawdź `grep -rn "facts\|big" src`, że nic innego ich nie używa.

- [ ] **Step 5: Run the tests and the type check**

Run: `npx tsc --noEmit && npm test`
Expected: bez błędów, wszystkie testy PASS.

- [ ] **Step 6: Verify in the browser** (`preview_start`, serwer uruchomiony przez Ciebie, potem go zatrzymaj)
  - Szeroki ekran (~1400 px): dwa paski obok siebie, plakietki w jednej-dwóch liniach.
  - Wąski (`preview_resize` 320 × 700): nic ucięte, brak poziomego przewijania (`document.documentElement.scrollWidth <= innerWidth`).
  - Zmień kolor płytek ścian na jasny, ciemny i środkowy szary w panelu Płytki: tekst na pasku czytelny.
  - Brak błędów w konsoli.

- [ ] **Step 7: Commit**

```bash
git add src/ui/ResultCards.tsx src/ui/ResultCards.test.tsx src/styles.css
git commit -m "feat(ui): tile-colored results band with wrapping chips"
```
