# Języki (PL/EN) i waluta w ustawieniach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cały interfejs po polsku i po angielsku (i18next), język wykrywany z przeglądarki, waluta zapisana w projekcie, oba ustawienia w panelu pod ikoną koła zębatego, a `dist/` jako kilka statycznych plików z edytowalnymi `locales/*.js`, działający po dwukliku.

**Architecture:** Pliki językowe to zwykłe skrypty w `public/locales/`, które wpisują się do `window.PLANNER_LOCALES`. `src/i18n` inicjuje i18next synchronicznie z tego obiektu i daje funkcje formatowania zależne od języka i waluty. `src/engine` przestaje produkować tekst: zwraca klucze i liczby, a tekst składa UI przez `t()`. Build Vite daje jeden klasyczny skrypt (IIFE) + CSS, a mała wtyczka usuwa z HTML `type="module"` i `crossorigin`.

**Tech Stack:** TypeScript 7 (strict), React 19, i18next 27, react-i18next 18, i18next-browser-languagedetector 8, Vite 8, Vitest 5 (jsdom per plik).

**Spec:** `docs/superpowers/specs/2026-12-21-jezyki-i-waluta-design.md` (zatwierdzona).

## Global Constraints

- `dist/index.html` otwarty przez `file://` musi działać: brak `type="module"`, brak `crossorigin`, brak `fetch` i dynamicznego `import()`.
- Pliki językowe: `public/locales/<kod>.js`, format `window.PLANNER_LOCALES = window.PLANNER_LOCALES || {}; window.PLANNER_LOCALES.<kod> = { name, translation: { … } };`. Klucze płaskie z kropką (`header.settings`). Liczba mnoga przez końcówki i18next (`_one/_few/_many/_other`), zmienne `{{x}}`. W `dist/locales/` nazwy bez hasha.
- Język: zapamiętany ręczny wybór (`localStorage` `planner-plytek/lang`) → pierwszy język z `navigator.languages` z plikiem (po kodzie podstawowym) → `en`. Wykryty język **nie** jest zapisywany (`caches: []`).
- Język nie trafia do projektu ani eksportu. Przy zmianie: `document.documentElement.lang` i `document.title` („Planner płytek” / „Tile Planner”).
- Waluty: `PLN, EUR, USD, GBP, SEK, NOK, DKK, CHF, CZK`. `project.currency` opcjonalne przy odczycie; brak lub nieznany kod → `"PLN"`; wersja schematu zostaje `1`.
- Zmiana waluty nie zmienia cen. „Nowy projekt” zachowuje bieżącą walutę i bierze jej domyślne ceny.
- Liczby według języka (`pl` „19,89”, `en` „19.89”). Wymiary w cm, bez jednostek imperialnych.
- Tekst w `<b>` w pomocy zostaje w tłumaczeniu jako znacznik i renderuje się przez `<Trans>`.
- Teksty PL bez zmian treści (istniejące testy z polskimi tekstami mają przechodzić; zmieniają się tylko tam, gdzie zmienia się kształt danych z `engine`).
- Commit po każdym zadaniu, ścieżkami (`git add -- <pliki>`), stopka `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Testy: `npx vitest run`, typy: `npx tsc --noEmit`.

## Review Focus

- Teksty bez polskich znaków („Razem”, „netto”, „szt.”, „Prosto”, „okno”) zostają po polsku w EN, bo test diakrytyków ich nie łapie. Test w zadaniu 9 sprawdza też listę takich słów.
- Przeglądarka z językiem bez pliku i bez regionu (`["fr"]`): interfejs EN, waluta EUR, bez wyjątku z `Intl.Locale(...).maximize()` dla nietypowego tagu (np. `"x-pig-latin"`, pusty `navigator.languages`). Test w zadaniu 3.
- Zapisany w `localStorage` kod języka, którego już nie ma (np. `"de"` po usunięciu pliku): aplikacja startuje w języku wykrytym, nie pusto. Test w zadaniu 2.
- Plik językowy bez jakiegoś klucza (tłumacz coś pominął): pokazuje się tekst angielski, nie klucz. Test w zadaniu 2.
- Import projektu z nieznaną walutą (`"JPY"`) albo bez waluty: wczytuje się jako PLN, ceny bez zmian. Test w zadaniu 3.

---

### Task 1: Build wieloplikowy, działający z `file://`

**Files:**
- Modify: `vite.config.ts`, `index.html`, `package.json`, `package-lock.json`
- Create: `public/locales/pl.js`, `public/locales/en.js` (na razie tylko `name` i `app.title`)
- Create: `build/fileProtocol.ts` (wtyczka Vite)
- Test: `tests/dist.test.ts`

**Interfaces:**
- Produces: `fileProtocol(): Plugin` w `build/fileProtocol.ts`; pliki `public/locales/{pl,en}.js` z kluczem `app.title` („Planner płytek” / „Tile Planner”), polem `name` („Polski” / „English”) i komentarzem dla tłumacza (po angielsku: co tłumaczyć, czego nie ruszać, jak dodać język: nowy plik + linia `<script>` w `index.html`).

- [ ] **Step 1: Napisz test `tests/dist.test.ts`**, który uruchamia `build()` z API Vite z `build.outDir` w katalogu tymczasowym (`os.tmpdir()`), a potem sprawdza:
  ```ts
  expect(existsSync(join(out, "index.html"))).toBe(true);
  expect(existsSync(join(out, "locales/pl.js"))).toBe(true);
  expect(existsSync(join(out, "locales/en.js"))).toBe(true);
  const html = readFileSync(join(out, "index.html"), "utf8");
  expect(html).not.toMatch(/type="module"/);
  expect(html).not.toMatch(/crossorigin/);
  expect(html.indexOf("locales/pl.js")).toBeLessThan(html.search(/assets\/[^"]+\.js/));
  expect(readdirSync(join(out, "assets")).filter(f => f.endsWith(".js"))).toHaveLength(1);
  ```
  Timeout testu 60 s.
- [ ] **Step 2: Uruchom** `npx vitest run tests/dist.test.ts`. Oczekiwane: FAIL (brak `locales/`, jest `type="module"`).
- [ ] **Step 3: Zmień build.** Usuń `vite-plugin-singlefile` (`npm uninstall vite-plugin-singlefile`). W `vite.config.ts`: format wyjścia `iife`, jeden plik JS (bez dzielenia), `base: "./"`, wtyczka `fileProtocol()`, która w `transformIndexHtml` (faza po budowaniu, tylko `apply: "build"`) usuwa `type="module"` i `crossorigin` z tagów skryptów/linków i dodaje `defer` do skryptu aplikacji. W `index.html` dodaj przed skryptem aplikacji `<script src="./locales/pl.js"></script>` i `<script src="./locales/en.js"></script>`. Dodaj `tests` do `include` w `tsconfig.json`, jeśli tsc tego wymaga.
- [ ] **Step 4: Uruchom** `npx vitest run tests/dist.test.ts` → PASS, potem `npm run build` → bez błędów, `npm run dev` startuje (preview „app”), konsola bez błędów.
- [ ] **Step 5: Ręcznie** otwórz `dist/index.html` przez `file://` (np. `open dist/index.html`) i potwierdź, że aplikacja się renderuje.
- [ ] **Step 6: Commit** `Build: static multi-file dist that works from file://`.

### Task 2: Rdzeń i18n, formatowanie i konfiguracja testów

**Files:**
- Create: `src/i18n/index.ts`, `src/i18n/format.ts`, `src/i18n/window.d.ts`, `src/test/setup.ts`
- Modify: `package.json` (i18next, react-i18next, i18next-browser-languagedetector), `vite.config.ts` (`test.setupFiles: ["src/test/setup.ts"]`), `src/main.tsx` (wywołanie `initI18n()` przed `render`)
- Test: `src/i18n/i18n.test.ts`, `src/i18n/format.test.ts`

**Interfaces:**
- Consumes: `window.PLANNER_LOCALES` z zadania 1.
- Produces:
  - `type LocaleFile = { name: string; translation: Record<string, string> }`; `declare global { interface Window { PLANNER_LOCALES?: Record<string, LocaleFile> } }`.
  - `initI18n(opts?: { lng?: string }): i18n` (synchronicznie: `initAsync: false`, `resources` z `window.PLANNER_LOCALES`, `supportedLngs` = jego klucze, `fallbackLng: "en"`, `load: "languageOnly"`, `nonExplicitSupportedLngs: true`, `escapeValue: false`, detektor `order: ["localStorage","navigator"]`, `lookupLocalStorage: "planner-plytek/lang"`, `caches: []`).
  - `availableLanguages(): { code: string; name: string }[]` (kolejność wczytania).
  - `setLanguage(code: string): void` (zmienia język i zapisuje do `localStorage`).
  - `LANG_KEY = "planner-plytek/lang"`.
  - Nasłuch `languageChanged` ustawia `document.documentElement.lang` i `document.title = t("app.title")`.
  - `src/i18n/format.ts`: `type Fmt = { num(v: number, maxFrac?: number): string; m2(cm2: number): string; money(v: number): string; unitPrice(v: number): string }`; `makeFmt(lang: string, currency: string): Fmt`; hook `useFmt(currency: string): Fmt` (język z `useTranslation().i18n.language`). `num` bez grupowania, domyślnie maks. 1 miejsce; `m2` zawsze 2 miejsca; `money` waluta bez części ułamkowej; `unitPrice` waluta z 0–2 miejscami.
  - `src/test/setup.ts`: `globalThis.window ??= globalThis`; czyta `public/locales/*.js` przez `fs` i wykonuje (`new Function("window", code)(globalThis.window)`); `initI18n({ lng: "pl" })`; `beforeEach(() => i18n.changeLanguage("pl"))`.

- [ ] **Step 1: Napisz testy** w `src/i18n/i18n.test.ts` (`// @vitest-environment jsdom`):
  - `detects first supported browser language`: ustaw `navigator.languages = ["de-DE","pl"]`, `localStorage` pusty, `initI18n()` → `i18n.language` = `"pl"`.
  - `falls back to English`: `["fr"]` → `"en"`.
  - `stored choice wins`: `localStorage[LANG_KEY] = "en"`, `["pl"]` → `"en"`.
  - `stale stored language is ignored`: `localStorage[LANG_KEY] = "de"`, `["pl"]` → `"pl"`.
  - `detected language is not stored`: po `initI18n()` z `["pl"]` → `localStorage.getItem(LANG_KEY)` = `null`.
  - `setLanguage stores and updates document`: `setLanguage("en")` → `localStorage` = `"en"`, `document.documentElement.lang` = `"en"`, `document.title` = `"Tile Planner"`.
  - `missing key falls back to English`: dodaj do zasobów `en` klucz `test.only` = `"Only"`, przy `pl` `t("test.only")` = `"Only"`.
  - `availableLanguages` = `[{ code: "pl", name: "Polski" }, { code: "en", name: "English" }]`.
- [ ] **Step 2: Napisz testy** w `src/i18n/format.test.ts`: `makeFmt("pl","PLN").m2(198929)` = `"19,89"`; `makeFmt("en","PLN").m2(198929)` = `"19.89"`; `makeFmt("pl","PLN").num(12.25)` = `"12,3"`; `makeFmt("en","GBP").money(1234)` zawiera `"£"` i `"1,234"`; `makeFmt("pl","PLN").money(1234)` zawiera `"zł"`; `makeFmt("pl","PLN").unitPrice(12.5)` zawiera `"12,5"`.
- [ ] **Step 3: Uruchom** `npx vitest run src/i18n` → FAIL (brak modułów).
- [ ] **Step 4: Zaimplementuj** moduły z Interfaces. Zainstaluj pakiety (`npm i i18next react-i18next i18next-browser-languagedetector`).
- [ ] **Step 5: Uruchom** `npx vitest run` (cały zestaw: setup nie może zepsuć istniejących testów) i `npx tsc --noEmit` → PASS.
- [ ] **Step 6: Commit** `i18n core: i18next init, language detection, locale-aware formatting`.

### Task 3: Waluta w projekcie

**Files:**
- Create: `src/config/currencies.ts`
- Modify: `src/engine/types.ts` (`Project.currency: CurrencyCode`), `src/engine/defaults.ts`, `src/state/schema.ts`, `src/state/reducer.ts`, `src/state/useProject.ts`
- Test: `src/config/currencies.test.ts`, `src/state/state.test.ts`

**Interfaces:**
- Produces:
  - `CURRENCIES = ["PLN","EUR","USD","GBP","SEK","NOK","DKK","CHF","CZK"] as const`; `type CurrencyCode = typeof CURRENCIES[number]`; `isCurrency(x: unknown): x is CurrencyCode`.
  - `DEFAULT_PRICES: Record<CurrencyCode, { pricePerM2: number; bagPrice: number; packPrice: number }>` (PLN: 120 / 70 / 35; pozostałe przeliczone orientacyjnie i zaokrąglone, np. EUR 30 / 16 / 8).
  - `detectCurrency(languages: readonly string[]): CurrencyCode`: region pierwszego tagu przez `new Intl.Locale(tag).maximize().region` (w `try`), mapa region→waluta (PL→PLN, SE→SEK, NO→NOK, DK→DKK, GB→GBP, US→USD, CH→CHF, CZ→CZK, kraje strefy euro→EUR), w pozostałych przypadkach `"EUR"`.
  - `defaultProject(currency: CurrencyCode = "PLN"): Project` i `defaultTiles(s, currency = "PLN")` z cenami z `DEFAULT_PRICES`.
  - Akcja reducera `{ type: "setCurrency"; currency: CurrencyCode }` (zmienia tylko `currency`); `reset` → `defaultProject(state.currency)`.
  - `useProject`: start `loadProject() ?? defaultProject(detectCurrency(navigator.languages))`.
  - `parseProject`: `currency: isCurrency(x.currency) ? x.currency : "PLN"`.

- [ ] **Step 1: Napisz testy** w `src/config/currencies.test.ts`: `detectCurrency(["en-GB"])` = `"GBP"`, `["en"]` = `"USD"`, `["fr-FR"]` = `"EUR"`, `["pl"]` = `"PLN"`, `["sv"]` = `"SEK"`, `["ja-JP"]` = `"EUR"`, `[]` = `"EUR"`, `["x-pig-latin"]` = `"EUR"` (bez wyjątku); każdy kod z `CURRENCIES` ma wpis w `DEFAULT_PRICES` z liczbami > 0.
- [ ] **Step 2: Dopisz testy** w `src/state/state.test.ts`: projekt bez `currency` → `parseProject(...).currency` = `"PLN"`, a ceny bez zmian; `currency: "JPY"` → `"PLN"`; `setCurrency` na `"EUR"` nie zmienia `wallTiles.pricePerM2`, `chem.bagPrice`, `chem.packPrice`; `reset` przy `currency: "SEK"` daje projekt z `currency: "SEK"` i `floorTiles.pricePerM2 === DEFAULT_PRICES.SEK.pricePerM2`; `exportJson` → `importJson` zachowuje `currency`.
- [ ] **Step 3: Uruchom** `npx vitest run src/config src/state` → FAIL.
- [ ] **Step 4: Zaimplementuj** zgodnie z Interfaces.
- [ ] **Step 5: Uruchom** `npx vitest run` i `npx tsc --noEmit` → PASS (istniejące wartości dla `defaultProject()` bez zmian, bo PLN = dzisiejsze ceny).
- [ ] **Step 6: Commit** `Currency stored in the project with per-currency default prices`.

### Task 4: Panel ustawień w nagłówku

**Files:**
- Create: `src/ui/SettingsMenu.tsx`
- Modify: `src/ui/icons.tsx` (`SettingsIcon`), `src/ui/Header.tsx`, `src/App.tsx`, `src/styles.css`, `public/locales/pl.js`, `public/locales/en.js`
- Test: `src/ui/settingsMenu.test.tsx`

**Interfaces:**
- Consumes: `availableLanguages`, `setLanguage` (zadanie 2); `CURRENCIES`, `CurrencyCode`, akcja `setCurrency` (zadanie 3).
- Produces: `SettingsMenu({ currency, onCurrency }: { currency: CurrencyCode; onCurrency(c: CurrencyCode): void })`. `Header` dostaje props `currency` i `onCurrency`. Klucze: `settings.title`, `settings.language`, `settings.currency`.

- [ ] **Step 1: Napisz testy** (`// @vitest-environment jsdom`):
  - `opens and closes`: przycisk z nazwą „Ustawienia” ma `aria-expanded="false"`; klik → panel widoczny, `aria-expanded="true"`; `Escape` → panel znika, fokus na przycisku; klik w `document.body` → panel znika.
  - `language select lists own-language names`: opcje = „Polski”, „English”; wybór `en` → przycisk ma nazwę „Settings”, `localStorage["planner-plytek/lang"]` = `"en"`.
  - `currency select`: opcje = 9 kodów z `CURRENCIES`, etykieta opcji zaczyna się od kodu i zawiera nazwę z `Intl.DisplayNames` (PL: „SEK – korona szwedzka”); zmiana wywołuje `onCurrency("SEK")`.
- [ ] **Step 2: Uruchom** `npx vitest run src/ui/settingsMenu.test.tsx` → FAIL.
- [ ] **Step 3: Zaimplementuj** `SettingsMenu` (przycisk `button.tool` z `SettingsIcon`, `title`/`aria-label` = `t("settings.title")`, panel wyrównany do prawej pod ikoną, dwa `<select>` z `<label>`), podłącz w `Header` jako ostatni przycisk, w `App` przekaż `project.currency` i `dispatch({ type: "setCurrency", currency })`. Styl jak `.tool` i okno pomocy.
- [ ] **Step 4: Uruchom** testy → PASS. Preview „app”: zrzut ekranu z otwartym panelem.
- [ ] **Step 5: Commit** `Settings panel in the header: language and currency`.

### Task 5: Komunikaty błędów jako klucze

**Files:**
- Modify: `src/engine/validate.ts`, `src/engine/results.ts` (`warnings`), `src/state/storage.ts`, `src/state/useProject.ts`, `src/App.tsx`, `src/ui/RoomStep.tsx`, `src/ui/WallsStep.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/TilesStep.tsx`, `src/ui/ResultCards.tsx`, `src/ui/CostView.tsx`, `src/engine/cost.ts` (`issues`), locale files
- Test: `src/engine/validate.test.ts`, `src/state/state.test.ts`, istniejące testy UI

**Interfaces:**
- Produces:
  - `type Msg = { key: string; params?: Record<string, string | number> }` w `src/engine/types.ts`.
  - `Issue.msg: Msg` (zamiast `message`). Klucze: `errors.dimPositive`, `errors.nonNegative`, `errors.notchSmaller`, `errors.stemInBeam`, `errors.tileHeightAboveRoom`, `errors.openingOutside`, `errors.zoneAboveRoom`, `errors.openingsOverlap`, `errors.herringboneRect` (i pozostałe obecne w `validate.ts`).
  - Ostrzeżenie o wąskich paskach w `results.ts`: `warnings: Msg[]` z `{ key: "results.narrowStrips", params: { count } }`.
  - `importJson` → `{ ok: false; msg: Msg }` (`errors.notAProject`, `errors.newerVersion` z `{ version }`). `useProject().saveError: Msg | null` (`errors.storageQuota`, `errors.storageFailed`). `App`: `errors.readFailed`, `prompts.newProject`, `errors.fixDimensions`.
  - `CostSection.issues: Msg[]`.
  - Deduplikacja w UI po `msg.key + JSON.stringify(msg.params)`.

- [ ] **Step 1: Zmień testy** `validate.test.ts` i `state.test.ts` z porównań `message` na `msg.key` (np. `expect(issues[0].msg.key).toBe("errors.openingOutside")`). Testy UI sprawdzające polskie zdania zostają bez zmian.
- [ ] **Step 2: Uruchom** → FAIL.
- [ ] **Step 3: Zaimplementuj.** Przenieś każdy dotychczasowy polski tekst dosłownie do `pl.js` pod nowym kluczem, angielski odpowiednik do `en.js`. UI wyświetla `t(msg.key, msg.params)`.
- [ ] **Step 4: Uruchom** `npx vitest run` i `npx tsc --noEmit` → PASS; `grep -rn "message:" src/engine src/state` → brak tekstów.
- [ ] **Step 5: Commit** `Errors and warnings as message keys`.

### Task 6: Wyniki, lista powierzchni i koszty bez tekstu w engine

**Files:**
- Modify: `src/engine/areas.ts` (usunąć `listRows`, `ListRow`), `src/engine/cost.ts`, `src/engine/format.ts` (usunąć `m2`, `zl`, `plN`; zostają `parseNumber`, `round1`), `src/engine/shape.ts` (etykiety wymiarów → klucze), `src/ui/resultText.ts`, `src/ui/NumberField.tsx`, `src/ui/ListView.tsx`, `src/ui/CostView.tsx`, `src/ui/ResultCards.tsx`, locale files
- Create: `src/ui/listRows.ts`
- Test: `src/engine/areas.test.ts`, `src/engine/format.test.ts`, `src/ui/resultText.test.ts`, `src/ui/ResultCards.test.tsx`, nowy `src/ui/listRows.test.ts`

**Interfaces:**
- Consumes: `Fmt`, `useFmt` (zadanie 2); `project.currency` (zadanie 3).
- Produces:
  - `listRows(r: SurfaceReport, t: TFunction, f: Fmt): ListRow[]` w `src/ui/listRows.ts` (ten sam `ListRow` co dziś, tekst z `t`/`f`).
  - `costTable(r, p)` → `CostRow = { item: "tiles" | "glue" | "grout"; qty: number; unit: "packs" | "pcs" | "bags" | "packsChem"; m2?: number; kgPer?: number; unitPrice: number | null; value: number | null }`, `CostSection = { surface; rows; total; skipped; issues: Msg[] }` (bez `title`).
  - `inputDims(kind)` zwraca `{ id, labelKey }` zamiast polskiej etykiety (klucze `dims.width`, `dims.depth`, `dims.notchWidth`, …).
  - `resultText.ts`: każda funkcja dostaje `(t: TFunction, f: Fmt, …)`: `wasteHint(t, pattern)`, `packNote(t, f, tiles)`, `kgText(f, kg)`, `glueText(t, f, bags, kg)`, `groutText(t, f, packs, kg)`, `packsText(t, packs)`, `diffText(t, pcs, pct)`, `glueHint(t, f, a, b)`.
  - `NumberField`: wyświetlanie przez `useFmt(...).num` (język z i18n).
  - Liczba mnoga: klucze `units.packs_*`, `units.bags_*`, `units.chemPacks_*`, `units.pcs` (PL: `_one/_few/_many`, EN: `_one/_other`).

- [ ] **Step 1: Przenieś testy** `listRows` z `areas.test.ts` do `src/ui/listRows.test.ts` (z `t` i `makeFmt("pl","PLN")`, oczekiwania tekstowe bez zmian) i dopisz jeden przypadek EN: wiersz netto dla `defaultProject()` w EN ma `area` z kropką dziesiętną. W `format.test.ts` usuń testy `m2`/`zl`/`plN` (pokryte w `src/i18n/format.test.ts`). W `resultText.test.ts` dodaj argumenty `t`, `f`; dopisz `packsText(t, 5)` = `"5 paczek"` (PL) i `"5 packs"` (EN). `costTable`: test na liczby (`rows[0].qty`, `unitPrice`, `value`) dla `defaultProject()`.
- [ ] **Step 2: Uruchom** → FAIL.
- [ ] **Step 3: Zaimplementuj.** `CostView` składa ilość („3 paczki · 4,29 m²”, „5 worków po 25 kg”) i cenę jednostkową (`f.unitPrice(v) + t("units.perM2")` itd.), sumy przez `f.money`.
- [ ] **Step 4: Uruchom** `npx vitest run` i `npx tsc --noEmit` → PASS; `grep -rn "pl-PL" src` → brak.
- [ ] **Step 5: Commit** `Results, area list and costs formatted in the UI per language and currency`.

### Task 7: Teksty formularzy

**Files:**
- Modify: `src/App.tsx`, `src/ui/RoomStep.tsx`, `src/ui/SurfaceStep.tsx`, `src/ui/WallsStep.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/TilesStep.tsx`, `src/ui/LayoutOptions.tsx` (`RULE_LABELS` → klucze `rules.*`), `src/ui/LookFields.tsx`, `src/ui/PhotoCrop.tsx`, `src/ui/HeightSuggest.tsx`, `src/ui/WallPicker.tsx`, `src/ui/PlanSketch.tsx`, `src/ui/Stage.tsx`, `src/ui/Step.tsx`, `src/ui/ShapeSchema.tsx`, `src/ui/Header.tsx`, `src/ui/contrast.ts`, locale files
- Test: istniejące testy UI (`panel`, `wallBlock`, `zone`, `startV`, `layoutOptions*`, `heightSuggest`)

**Interfaces:**
- Consumes: `useTranslation`, `useFmt`.
- Produces: klucze w obszarach `app.*`, `header.*`, `room.*`, `surface.*`, `walls.*`, `opening.*`, `tiles.*`, `rules.*`, `look.*`, `photo.*`, `stage.*`. `RULE_LABELS` zastąpione funkcją `ruleLabel(t, id)` (używa jej też pomoc).

- [ ] **Step 1: Uruchom** `npx vitest run src/ui` i zapisz stan wyjściowy (wszystko PASS).
- [ ] **Step 2: Zamień** każdy widoczny tekst, `title`, `aria-label`, `placeholder` i `alt` na `t()`; polski tekst dosłownie do `pl.js`, angielski do `en.js`. `aria-label` „Dane pomieszczenia” w `App` też.
- [ ] **Step 3: Uruchom** `npx vitest run src/ui` → PASS bez zmiany polskich oczekiwań; `npx tsc --noEmit` → PASS.
- [ ] **Step 4: Commit** `Form texts moved to locale files`.

### Task 8: Pomoc, diagramy i widoki

**Files:**
- Modify: `src/ui/help/HelpArticle.tsx`, `src/ui/help/diagrams.tsx`, `src/viz/FloorPlan.tsx`, `src/viz/WallElevation.tsx`, `src/viz/Scene3D.tsx`, `src/viz/scene/build.ts`, `src/viz/PieceLayers.tsx`, locale files
- Test: `src/ui/help/HelpArticle.test.tsx`, `src/ui/help/helpWiring.test.tsx`, `src/viz/WallElevation.test.tsx`

**Interfaces:**
- Consumes: `ruleLabel` (zadanie 7), `Fmt`.
- Produces: klucze `help.*`, `diagram.*`, `viz.*`. Akapity z `<b>` jako jeden klucz renderowany przez `<Trans i18nKey="…" components={{ b: <b /> }} />`. `scene/build.ts` (poza Reactem) dostaje gotowe teksty albo `t` jako parametr.

- [ ] **Step 1: Dopisz test** w `HelpArticle.test.tsx`: po `i18n.changeLanguage("en")` nagłówek to „How we count tiles” (albo przyjęte tłumaczenie), a pierwsza `figcaption` zawiera element `<b>`.
- [ ] **Step 2: Uruchom** → FAIL.
- [ ] **Step 3: Zaimplementuj.** Napisy w SVG (`<text>`) i `aria-label` diagramów też przez `t`; liczby przez `Fmt`.
- [ ] **Step 4: Uruchom** `npx vitest run` i `npx tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** `Help article, diagrams and views translated`.

### Task 9: Kompletność tłumaczeń i README

**Files:**
- Modify: `public/locales/en.js` (uzupełnienia), `README.md`
- Create: `src/i18n/locales.test.ts`, `src/i18n/noPolishInEn.test.tsx`

**Interfaces:**
- Consumes: wszystkie klucze z zadań 4–8.

- [ ] **Step 1: Napisz `src/i18n/locales.test.ts`:** dla każdego pliku z `window.PLANNER_LOCALES` zbiór kluczy po zdjęciu końcówek `_one/_few/_many/_other` = zbiór z `pl`; klucz liczby mnogiej w `en` ma `_one` i `_other`, w `pl` `_one`, `_few`, `_many`; zbiór zmiennych `{{…}}` w każdym tłumaczeniu = zbiór w `pl` dla tego klucza; zbiór znaczników `<…>` też zgodny.
- [ ] **Step 2: Napisz `src/i18n/noPolishInEn.test.tsx`** (`// @vitest-environment jsdom`): `i18n.changeLanguage("en")`, render `App` (otwarte kroki pokoju i powierzchni, każdy widok `Stage`: lista, koszty, ściana, podłoga; Scene3D można pominąć lub zamockować jak w istniejących testach) i `HelpArticle`. Sprawdź `textContent` oraz wszystkie `aria-label`, `title`, `placeholder`, `alt`: brak `/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/` i brak słów `/\b(Razem|netto|szt\.|Prosto|okno|drzwi|strefa|Ściana|paczk)/`.
- [ ] **Step 3: Uruchom** → FAIL na brakujących tłumaczeniach; uzupełnij `en.js` prostym, naturalnym angielskim (ton jak polski oryginał) i powtórz do PASS.
- [ ] **Step 4: README:** sekcja „Tłumaczenia” (pliki `public/locales/` i `dist/locales/`, poprawianie tekstu w gotowym `dist/` bez przebudowy, dodanie języka: skopiuj `en.js` do `<kod>.js`, zmień `name` i teksty, dodaj `<script src="./locales/<kod>.js">` w `index.html`), poprawiona sekcja „Uruchomienie bez serwera” (cały katalog `dist/` trzeba trzymać razem), wzmianka o ustawieniach języka i waluty.
- [ ] **Step 5: Uruchom** `npx vitest run`, `npx tsc --noEmit`, `npm run build`; otwórz `dist/index.html` przez `file://`, przełącz na English i SEK, sprawdź koszty i pomoc.
- [ ] **Step 6: Commit** `Complete English translation, locale consistency tests, README`.
