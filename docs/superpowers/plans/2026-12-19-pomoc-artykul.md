# Pomoc: artykuł o układaniu i liczeniu płytek — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trzy ikony „?" (nagłówek, panel „Opcje układania", wyniki) otwierają okno z krótkim artykułem o metodach liczenia i opcjach układania, z rysunkami SVG.

**Architecture:** Stan „otwarte / która część" żyje w `App`; ikony dostają go przez React context (`useHelp().open(section)`), więc nie trzeba przekazywać propsów przez `Header`, `TilesStep`, `LayoutOptions`, `ResultCards`. Poza providerem context jest pustą funkcją, dzięki czemu istniejące testy komponentów działają bez zmian. Okno to nowy `HelpArticle` w stylu istniejącego `.modal`; rysunki to małe komponenty SVG.

**Tech Stack:** React 19, TS strict, Vitest 5 (jsdom per plik: `// @vitest-environment jsdom`), `react-dom/client` + `act` jak w `layoutOptionsFocus.test.tsx`.

**Spec:** `docs/superpowers/specs/2026-12-19-pomoc-artykul-design.md`

## Global Constraints

- Język UI i treści: polski, zdania krótkie, prosty język.
- Część artykułu: `type HelpSection = "top" | "options" | "results"`; nagłówek → `"top"`, panel → `"options"`, wyniki → `"results"`.
- Zamknięcie: przycisk „Zamknij", Esc, kliknięcie w tło; fokus wraca na element, z którego otwarto.
- Stan pomocy nie trafia do projektu ani do zapisu.
- Bez plików graficznych: rysunki to SVG w kodzie, `role="img"` z `aria-label`.
- Nazwy opcji w artykule = `RULE_LABELS` z `src/ui/LayoutOptions.tsx` (te same teksty co w panelu).
- Bez zmian w obliczeniach (`src/engine`).
- Commity po ścieżkach, z `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Klik „?" wewnątrz `<summary>` nie może zwijać panelu „Opcje układania" (test: zdarzenie `click` ma `defaultPrevented`).
2. Esc zamyka tylko otwarte okno, a nasłuch znika po zamknięciu (brak wycieku, brak zamykania cudzych okien).
3. `scrollIntoView` nie istnieje w jsdom ani w starych przeglądarkach: brak wyjątku.
4. Komponenty z ikoną renderowane bez providera (stare testy) nie wywalają się.
5. Wąski ekran: rysunki mają `width:100%`, okno się przewija; brak poziomego przewijania.

---

### Task 1: Okno z artykułem, rysunki i przycisk „?"

**Files:**
- Create: `src/ui/help/HelpContext.tsx`
- Create: `src/ui/help/diagrams.tsx`
- Create: `src/ui/help/HelpArticle.tsx`
- Create: `src/ui/help/HelpArticle.test.tsx`
- Modify: `src/styles.css` (reguły `.help-*`, `.help-btn`)

**Interfaces:**
- Produces (`HelpContext.tsx`):
  - `export type HelpSection = "top" | "options" | "results";`
  - `export const HelpContext: React.Context<{ open(section: HelpSection): void }>` z domyślną wartością `{ open: () => {} }`.
  - `export function HelpButton({ section, label }: { section: HelpSection; label: string }): JSX.Element` — `<button type="button" className="help-btn" aria-label={label}>?</button>`; `onClick` robi `e.preventDefault(); e.stopPropagation(); open(section)`.
- Produces (`HelpArticle.tsx`): `export function HelpArticle({ section, onClose }: { section: HelpSection; onClose(): void }): JSX.Element`.
  - `role="dialog" aria-modal="true" aria-label="Pomoc: układanie i liczenie płytek"` wewnątrz `.modal-backdrop`; przycisk `Zamknij`.
  - Części z `id`: `help-methods` (metody i różnice), `help-options` (opcje układania). `"top"` przewija do góry, `"results"` do `help-methods`, `"options"` do `help-options`.
- Produces (`diagrams.tsx`): komponenty bez propsów: `AreaDiagram`, `LayoutDiagram`, `DoorWallDiagram`, `ViewAxisDiagram`, `NoNarrowDiagram`, `WallsMatchFloorDiagram`. Każdy zwraca `<svg viewBox=… role="img" aria-label=…>`; `aria-label` opisuje zasadę jednym zdaniem.

- [ ] **Step 1: Napisz testy (RED)** w `HelpArticle.test.tsx` (`// @vitest-environment jsdom`, harness jak w `layoutOptionsFocus.test.tsx`). Testy:
  - `renderuje części i etykiety opcji z panelu`: `document.body.textContent` zawiera każdą wartość `RULE_LABELS` i teksty „Z powierzchni" oraz „Z ułożenia"; w DOM są `#help-methods` i `#help-options`; każdy z 6 rysunków ma `role="img"`.
  - `Zamknij, Esc i tło wołają onClose`: trzy osobne `act` (klik przycisku „Zamknij", `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))`, klik w `.modal-backdrop` na samym tle), `onClose` wołane po razie; klik w `.modal` nie woła.
  - `Esc po odmontowaniu nie woła onClose` (nasłuch usunięty).
  - `fokus: trafia do "Zamknij" po otwarciu i wraca na element wywołujący po odmontowaniu`.
  - `scrollIntoView brak w środowisku: bez wyjątku` (jsdom go nie ma; render z `section="options"` nie rzuca).
  - `HelpButton: klik woła open(section) i ma defaultPrevented` (provider z `vi.fn()`, `button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))`).
  - `HelpButton bez providera: klik nie rzuca`.

- [ ] **Step 2: Uruchom testy, upewnij się, że padają**

Run: `npx vitest run src/ui/help/HelpArticle.test.tsx`
Expected: FAIL (brak modułów).

- [ ] **Step 3: Zaimplementuj `HelpContext.tsx`, `diagrams.tsx`, `HelpArticle.tsx` i style.**
  - Treść zgodnie ze specyfikacją, część „Treść": (1) Dwie metody liczenia — dwa krótkie akapity + `AreaDiagram` (pole podzielone na równe płytki) i `LayoutDiagram` (układ z docinkami przy brzegu zaznaczonymi kreskowaniem); (2) Dlaczego wyniki się różnią i która liczba jest „Do kupienia" (z ułożenia + stłuczki); (3) Opcje układania: nagłówek `RULE_LABELS[id]` + jedno–dwa zdania + rysunek, w kolejności z panelu; na końcu zdanie o „Start" i o tym, że opcje działają tylko w układzie Prosto, a wyższa ma pierwszeństwo.
  - Rysunki: planarny rzut, kolory z istniejących zmiennych/palety (`#CDD2D1` fuga, `#fff` płytka, `#1E3A9E` akcent jak w `icons.tsx`), docinki kreskowane; stały `viewBox`, CSS `width:100%; height:auto`.
  - Fokus: `useEffect` zapamiętuje `document.activeElement`, ustawia fokus na „Zamknij", w cleanupie przywraca; nasłuch `keydown` Esc na `document` z cleanupem; przewijanie: `document.getElementById(...)?.scrollIntoView?.()`.
  - CSS: `.help-btn` (okrągły ~20 px, `border:1px solid var(--grout)`, tło `var(--tile)`, `color:var(--pencil)`, `:focus-visible` jak `.arrows button`), `.help-article` (nagłówki, `figure` z `figcaption`), `svg { max-width:100%; }`; okno wąskie: `.modal.help-article { max-width:min(640px,100%) }`.

- [ ] **Step 4: Uruchom testy i `npx tsc --noEmit`**

Run: `npx vitest run src/ui/help/HelpArticle.test.tsx && npx tsc --noEmit`
Expected: wszystkie PASS, tsc bez błędów.

- [ ] **Step 5: Commit**

```bash
git add src/ui/help src/styles.css
git commit -m "feat(ui): help article dialog with diagrams and help button"
```

---

### Task 2: Podpięcie trzech ikon i stanu w App

**Files:**
- Modify: `src/App.tsx` (stan `help`, provider, render okna)
- Modify: `src/ui/Header.tsx` (ikona obok tytułu)
- Modify: `src/ui/LayoutOptions.tsx` (ikona w `<summary>` po tekście „Opcje układania")
- Modify: `src/ui/ResultCards.tsx` (ikona w chipie „Różnica metod")
- Test: `src/ui/help/helpWiring.test.tsx`

**Interfaces:**
- Consumes (Task 1): `HelpContext`, `HelpButton`, `HelpSection`, `HelpArticle`.
- Produces: brak nowych eksportów. `App` trzyma `const [help, setHelp] = useState<HelpSection | null>(null)`; `HelpContext.Provider value={{ open: setHelp }}` otacza `<div className="app">`; `{help && <HelpArticle section={help} onClose={() => setHelp(null)} />}`.

- [ ] **Step 1: Napisz testy (RED)** w `helpWiring.test.tsx` (`// @vitest-environment jsdom`):
  - `App: ikona w nagłówku otwiera artykuł; Zamknij go zamyka` (render `<App />`, klik `button[aria-label="Pomoc: jak liczymy płytki"]`, jest `role="dialog"`, po „Zamknij" brak dialogu).
  - `ikona przy Opcjach układania otwiera część "options" i nie zwija panelu`: po kliku `details.layout-options` nadal ma atrybut `open`, a dialog istnieje; `#help-options` jest w DOM.
  - `ikona przy wynikach (Różnica metod) otwiera okno`: `button[aria-label="Pomoc: różnica między metodami"]` w `.results`.
  - `komponenty bez providera renderują się` (`renderToStaticMarkup(<LayoutOptions …/>)` i `<ResultCards …/>` nie rzucają; istniejące testy dalej przechodzą).
  Etykiety przycisków (dokładnie): nagłówek `Pomoc: jak liczymy płytki`, panel `Pomoc: opcje układania`, wyniki `Pomoc: różnica między metodami`.

- [ ] **Step 2: Uruchom testy, upewnij się, że padają**

Run: `npx vitest run src/ui/help/helpWiring.test.tsx`
Expected: FAIL (brak ikon).

- [ ] **Step 3: Podepnij ikony i stan** zgodnie z Interfaces. W `Header` ikona sekcji `"top"` w `.brand` po `<h1>`; w `LayoutOptions` wewnątrz `<summary>`; w `ResultCards` jako dziecko chipa `Różnica metod` (po wartości). Nie zmieniaj istniejących tekstów ani kolejności chipów.

- [ ] **Step 4: Pełne testy i typy**

Run: `npx tsc --noEmit && npm test`
Expected: tsc czysty, wszystkie testy PASS (dotychczasowe 332 + nowe).

- [ ] **Step 5: Sprawdź w przeglądarce** (`app` z `.claude/launch.json`): trzy ikony widoczne; „?" przy panelu nie zwija go; okno przewija do właściwej części; na wąskim ekranie brak poziomego przewijania. Zatrzymaj tylko własny serwer.

- [ ] **Step 6: Commit**

```bash
git add src/App.tsx src/ui/Header.tsx src/ui/LayoutOptions.tsx src/ui/ResultCards.tsx src/ui/help/helpWiring.test.tsx
git commit -m "feat(ui): open the help article from header, layout options and results"
```
