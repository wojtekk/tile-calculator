# Languages (PL/EN) and currency in settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The whole interface in Polish and English (i18next), the language detected from the browser, the currency stored in the project, both settings in a panel under a cogwheel icon, and `dist/` as a few static files with editable `locales/*.js`, working after a double click.

**Architecture:** The language files are plain scripts in `public/locales/` that register themselves in `window.PLANNER_LOCALES`. `src/i18n` initialises i18next synchronously from that object and provides formatting functions that depend on the language and the currency. `src/engine` stops producing text: it returns keys and numbers, and the UI composes the text through `t()`. The Vite build produces one classic script (IIFE) + CSS, and a small plugin removes `type="module"` and `crossorigin` from the HTML.

**Tech Stack:** TypeScript 7 (strict), React 19, i18next 27, react-i18next 18, i18next-browser-languagedetector 8, Vite 8, Vitest 5 (jsdom per file).

**Spec:** `docs/superpowers/specs/2026-12-21-jezyki-i-waluta-design.md` (approved).

## Global Constraints

- `dist/index.html` opened through `file://` must work: no `type="module"`, no `crossorigin`, no `fetch` and no dynamic `import()`.
- Language files: `public/locales/<code>.js`, format `window.PLANNER_LOCALES = window.PLANNER_LOCALES || {}; window.PLANNER_LOCALES.<code> = { name, translation: { … } };`. Flat keys with a dot (`header.settings`). Plurals through i18next endings (`_one/_few/_many/_other`), `{{x}}` variables. In `dist/locales/` the names have no hash.
- Language: remembered manual choice (`localStorage` `planner-plytek/lang`) → the first language from `navigator.languages` that has a file (by base code) → `en`. The detected language is **not** stored (`caches: []`).
- The language does not go into the project or the export. On a change: `document.documentElement.lang` and `document.title` ("Planner płytek" / "Tile Planner").
- Currencies: `PLN, EUR, USD, GBP, SEK, NOK, DKK, CHF, CZK`. `project.currency` is optional on read; a missing or unknown code → `"PLN"`; the schema version stays `1`.
- Changing the currency does not change the prices. "New project" keeps the current currency and takes its default prices.
- Numbers according to the language (`pl` "19,89", `en` "19.89"). Dimensions in cm, no imperial units.
- Text in `<b>` in the help stays in the translation as markup and is rendered through `<Trans>`.
- The PL texts keep their content (existing tests with Polish texts must pass; they change only where the shape of the `engine` data changes).
- A commit after each task, by path (`git add -- <files>`), footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Tests: `npx vitest run`, types: `npx tsc --noEmit`.

## Review Focus

- Texts without Polish characters ("Razem", "netto", "szt.", "Prosto", "okno") stay in Polish in EN, because the diacritics test does not catch them. The test in task 9 also checks a list of such words.
- A browser with a language that has no file and no region (`["fr"]`): EN interface, EUR currency, no exception from `Intl.Locale(...).maximize()` for an unusual tag (e.g. `"x-pig-latin"`, an empty `navigator.languages`). The test is in task 3.
- A language code stored in `localStorage` that no longer exists (e.g. `"de"` after the file is removed): the app starts in the detected language, not empty. The test is in task 2.
- A language file missing some key (the translator skipped something): the English text is shown, not the key. The test is in task 2.
- Importing a project with an unknown currency (`"JPY"`) or without a currency: it loads as PLN, prices unchanged. The test is in task 3.

---

### Task 1: A multi-file build that works from `file://`

**Files:**
- Modify: `vite.config.ts`, `index.html`, `package.json`, `package-lock.json`
- Create: `public/locales/pl.js`, `public/locales/en.js` (for now only `name` and `app.title`)
- Create: `build/fileProtocol.ts` (a Vite plugin)
- Test: `tests/dist.test.ts`

**Interfaces:**
- Produces: `fileProtocol(): Plugin` in `build/fileProtocol.ts`; the files `public/locales/{pl,en}.js` with the key `app.title` ("Planner płytek" / "Tile Planner"), the `name` field ("Polski" / "English") and a comment for the translator (in English: what to translate, what not to touch, how to add a language: a new file + a `<script>` line in `index.html`).

- [ ] **Step 1: Write the test `tests/dist.test.ts`**, which runs `build()` from the Vite API with `build.outDir` in a temporary directory (`os.tmpdir()`), and then checks:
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
  Test timeout 60 s.
- [ ] **Step 2: Run** `npx vitest run tests/dist.test.ts`. Expected: FAIL (no `locales/`, `type="module"` is present).
- [ ] **Step 3: Change the build.** Remove `vite-plugin-singlefile` (`npm uninstall vite-plugin-singlefile`). In `vite.config.ts`: output format `iife`, one JS file (no splitting), `base: "./"`, the `fileProtocol()` plugin, which in `transformIndexHtml` (the post-build phase, `apply: "build"` only) removes `type="module"` and `crossorigin` from script/link tags and adds `defer` to the app script. In `index.html` add, before the app script, `<script src="./locales/pl.js"></script>` and `<script src="./locales/en.js"></script>`. Add `tests` to `include` in `tsconfig.json` if tsc needs it.
- [ ] **Step 4: Run** `npx vitest run tests/dist.test.ts` → PASS, then `npm run build` → no errors, `npm run dev` starts (preview "app"), no errors in the console.
- [ ] **Step 5: Manually** open `dist/index.html` through `file://` (e.g. `open dist/index.html`) and confirm that the app renders.
- [ ] **Step 6: Commit** `Build: static multi-file dist that works from file://`.

### Task 2: i18n core, formatting and test configuration

**Files:**
- Create: `src/i18n/index.ts`, `src/i18n/format.ts`, `src/i18n/window.d.ts`, `src/test/setup.ts`
- Modify: `package.json` (i18next, react-i18next, i18next-browser-languagedetector), `vite.config.ts` (`test.setupFiles: ["src/test/setup.ts"]`), `src/main.tsx` (call `initI18n()` before `render`)
- Test: `src/i18n/i18n.test.ts`, `src/i18n/format.test.ts`

**Interfaces:**
- Consumes: `window.PLANNER_LOCALES` from task 1.
- Produces:
  - `type LocaleFile = { name: string; translation: Record<string, string> }`; `declare global { interface Window { PLANNER_LOCALES?: Record<string, LocaleFile> } }`.
  - `initI18n(opts?: { lng?: string }): i18n` (synchronously: `initAsync: false`, `resources` from `window.PLANNER_LOCALES`, `supportedLngs` = its keys, `fallbackLng: "en"`, `load: "languageOnly"`, `nonExplicitSupportedLngs: true`, `escapeValue: false`, detector `order: ["localStorage","navigator"]`, `lookupLocalStorage: "planner-plytek/lang"`, `caches: []`).
  - `availableLanguages(): { code: string; name: string }[]` (load order).
  - `setLanguage(code: string): void` (changes the language and stores it in `localStorage`).
  - `LANG_KEY = "planner-plytek/lang"`.
  - A `languageChanged` listener sets `document.documentElement.lang` and `document.title = t("app.title")`.
  - `src/i18n/format.ts`: `type Fmt = { num(v: number, maxFrac?: number): string; m2(cm2: number): string; money(v: number): string; unitPrice(v: number): string }`; `makeFmt(lang: string, currency: string): Fmt`; the hook `useFmt(currency: string): Fmt` (the language from `useTranslation().i18n.language`). `num` without grouping, by default at most 1 decimal place; `m2` always 2 decimal places; `money` a currency without a fractional part; `unitPrice` a currency with 0–2 decimal places.
  - `src/test/setup.ts`: `globalThis.window ??= globalThis`; reads `public/locales/*.js` through `fs` and executes them (`new Function("window", code)(globalThis.window)`); `initI18n({ lng: "pl" })`; `beforeEach(() => i18n.changeLanguage("pl"))`.

- [ ] **Step 1: Write the tests** in `src/i18n/i18n.test.ts` (`// @vitest-environment jsdom`):
  - `detects first supported browser language`: set `navigator.languages = ["de-DE","pl"]`, `localStorage` empty, `initI18n()` → `i18n.language` = `"pl"`.
  - `falls back to English`: `["fr"]` → `"en"`.
  - `stored choice wins`: `localStorage[LANG_KEY] = "en"`, `["pl"]` → `"en"`.
  - `stale stored language is ignored`: `localStorage[LANG_KEY] = "de"`, `["pl"]` → `"pl"`.
  - `detected language is not stored`: after `initI18n()` with `["pl"]` → `localStorage.getItem(LANG_KEY)` = `null`.
  - `setLanguage stores and updates document`: `setLanguage("en")` → `localStorage` = `"en"`, `document.documentElement.lang` = `"en"`, `document.title` = `"Tile Planner"`.
  - `missing key falls back to English`: add the key `test.only` = `"Only"` to the `en` resources; with `pl`, `t("test.only")` = `"Only"`.
  - `availableLanguages` = `[{ code: "pl", name: "Polski" }, { code: "en", name: "English" }]`.
- [ ] **Step 2: Write the tests** in `src/i18n/format.test.ts`: `makeFmt("pl","PLN").m2(198929)` = `"19,89"`; `makeFmt("en","PLN").m2(198929)` = `"19.89"`; `makeFmt("pl","PLN").num(12.25)` = `"12,3"`; `makeFmt("en","GBP").money(1234)` contains `"£"` and `"1,234"`; `makeFmt("pl","PLN").money(1234)` contains `"zł"`; `makeFmt("pl","PLN").unitPrice(12.5)` contains `"12,5"`.
- [ ] **Step 3: Run** `npx vitest run src/i18n` → FAIL (modules missing).
- [ ] **Step 4: Implement** the modules from Interfaces. Install the packages (`npm i i18next react-i18next i18next-browser-languagedetector`).
- [ ] **Step 5: Run** `npx vitest run` (the whole suite: the setup must not break the existing tests) and `npx tsc --noEmit` → PASS.
- [ ] **Step 6: Commit** `i18n core: i18next init, language detection, locale-aware formatting`.

### Task 3: Currency in the project

**Files:**
- Create: `src/config/currencies.ts`
- Modify: `src/engine/types.ts` (`Project.currency: CurrencyCode`), `src/engine/defaults.ts`, `src/state/schema.ts`, `src/state/reducer.ts`, `src/state/useProject.ts`
- Test: `src/config/currencies.test.ts`, `src/state/state.test.ts`

**Interfaces:**
- Produces:
  - `CURRENCIES = ["PLN","EUR","USD","GBP","SEK","NOK","DKK","CHF","CZK"] as const`; `type CurrencyCode = typeof CURRENCIES[number]`; `isCurrency(x: unknown): x is CurrencyCode`.
  - `DEFAULT_PRICES: Record<CurrencyCode, { pricePerM2: number; bagPrice: number; packPrice: number }>` (PLN: 120 / 70 / 35; the others converted approximately and rounded, e.g. EUR 30 / 16 / 8).
  - `detectCurrency(languages: readonly string[]): CurrencyCode`: the region of the first tag through `new Intl.Locale(tag).maximize().region` (in a `try`), a region→currency map (PL→PLN, SE→SEK, NO→NOK, DK→DKK, GB→GBP, US→USD, CH→CHF, CZ→CZK, eurozone countries→EUR), `"EUR"` in all other cases.
  - `defaultProject(currency: CurrencyCode = "PLN"): Project` and `defaultTiles(s, currency = "PLN")` with the prices from `DEFAULT_PRICES`.
  - A reducer action `{ type: "setCurrency"; currency: CurrencyCode }` (changes only `currency`); `reset` → `defaultProject(state.currency)`.
  - `useProject`: start `loadProject() ?? defaultProject(detectCurrency(navigator.languages))`.
  - `parseProject`: `currency: isCurrency(x.currency) ? x.currency : "PLN"`.

- [ ] **Step 1: Write the tests** in `src/config/currencies.test.ts`: `detectCurrency(["en-GB"])` = `"GBP"`, `["en"]` = `"USD"`, `["fr-FR"]` = `"EUR"`, `["pl"]` = `"PLN"`, `["sv"]` = `"SEK"`, `["ja-JP"]` = `"EUR"`, `[]` = `"EUR"`, `["x-pig-latin"]` = `"EUR"` (no exception); every code from `CURRENCIES` has an entry in `DEFAULT_PRICES` with numbers > 0.
- [ ] **Step 2: Add tests** in `src/state/state.test.ts`: a project without `currency` → `parseProject(...).currency` = `"PLN"`, and the prices unchanged; `currency: "JPY"` → `"PLN"`; `setCurrency` to `"EUR"` does not change `wallTiles.pricePerM2`, `chem.bagPrice`, `chem.packPrice`; `reset` with `currency: "SEK"` gives a project with `currency: "SEK"` and `floorTiles.pricePerM2 === DEFAULT_PRICES.SEK.pricePerM2`; `exportJson` → `importJson` keeps `currency`.
- [ ] **Step 3: Run** `npx vitest run src/config src/state` → FAIL.
- [ ] **Step 4: Implement** according to Interfaces.
- [ ] **Step 5: Run** `npx vitest run` and `npx tsc --noEmit` → PASS (the existing values for `defaultProject()` unchanged, because PLN = today's prices).
- [ ] **Step 6: Commit** `Currency stored in the project with per-currency default prices`.

### Task 4: Settings panel in the header

**Files:**
- Create: `src/ui/SettingsMenu.tsx`
- Modify: `src/ui/icons.tsx` (`SettingsIcon`), `src/ui/Header.tsx`, `src/App.tsx`, `src/styles.css`, `public/locales/pl.js`, `public/locales/en.js`
- Test: `src/ui/settingsMenu.test.tsx`

**Interfaces:**
- Consumes: `availableLanguages`, `setLanguage` (task 2); `CURRENCIES`, `CurrencyCode`, the `setCurrency` action (task 3).
- Produces: `SettingsMenu({ currency, onCurrency }: { currency: CurrencyCode; onCurrency(c: CurrencyCode): void })`. `Header` gets the props `currency` and `onCurrency`. Keys: `settings.title`, `settings.language`, `settings.currency`.

- [ ] **Step 1: Write the tests** (`// @vitest-environment jsdom`):
  - `opens and closes`: the button named "Ustawienia" has `aria-expanded="false"`; click → the panel is visible, `aria-expanded="true"`; `Escape` → the panel disappears, focus on the button; click on `document.body` → the panel disappears.
  - `language select lists own-language names`: the options = "Polski", "English"; choosing `en` → the button has the name "Settings", `localStorage["planner-plytek/lang"]` = `"en"`.
  - `currency select`: the options = the 9 codes from `CURRENCIES`, the option label starts with the code and contains the name from `Intl.DisplayNames` (PL: "SEK – korona szwedzka"); a change calls `onCurrency("SEK")`.
- [ ] **Step 2: Run** `npx vitest run src/ui/settingsMenu.test.tsx` → FAIL.
- [ ] **Step 3: Implement** `SettingsMenu` (a `button.tool` with `SettingsIcon`, `title`/`aria-label` = `t("settings.title")`, a panel aligned to the right under the icon, two `<select>` with `<label>`), plug it into `Header` as the last button, and in `App` pass `project.currency` and `dispatch({ type: "setCurrency", currency })`. Style like `.tool` and the help window.
- [ ] **Step 4: Run** the tests → PASS. Preview "app": a screenshot with the panel open.
- [ ] **Step 5: Commit** `Settings panel in the header: language and currency`.

### Task 5: Error messages as keys

**Files:**
- Modify: `src/engine/validate.ts`, `src/engine/results.ts` (`warnings`), `src/state/storage.ts`, `src/state/useProject.ts`, `src/App.tsx`, `src/ui/RoomStep.tsx`, `src/ui/WallsStep.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/TilesStep.tsx`, `src/ui/ResultCards.tsx`, `src/ui/CostView.tsx`, `src/engine/cost.ts` (`issues`), locale files
- Test: `src/engine/validate.test.ts`, `src/state/state.test.ts`, existing UI tests

**Interfaces:**
- Produces:
  - `type Msg = { key: string; params?: Record<string, string | number> }` in `src/engine/types.ts`.
  - `Issue.msg: Msg` (instead of `message`). Keys: `errors.dimPositive`, `errors.nonNegative`, `errors.notchSmaller`, `errors.stemInBeam`, `errors.tileHeightAboveRoom`, `errors.openingOutside`, `errors.zoneAboveRoom`, `errors.openingsOverlap`, `errors.herringboneRect` (and the others currently in `validate.ts`).
  - The narrow-strips warning in `results.ts`: `warnings: Msg[]` with `{ key: "results.narrowStrips", params: { count } }`.
  - `importJson` → `{ ok: false; msg: Msg }` (`errors.notAProject`, `errors.newerVersion` with `{ version }`). `useProject().saveError: Msg | null` (`errors.storageQuota`, `errors.storageFailed`). `App`: `errors.readFailed`, `prompts.newProject`, `errors.fixDimensions`.
  - `CostSection.issues: Msg[]`.
  - Deduplication in the UI by `msg.key + JSON.stringify(msg.params)`.

- [ ] **Step 1: Change the tests** `validate.test.ts` and `state.test.ts` from comparing `message` to `msg.key` (e.g. `expect(issues[0].msg.key).toBe("errors.openingOutside")`). UI tests that check Polish sentences stay unchanged.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Move each existing Polish text verbatim to `pl.js` under a new key, and the English equivalent to `en.js`. The UI displays `t(msg.key, msg.params)`.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit` → PASS; `grep -rn "message:" src/engine src/state` → no texts.
- [ ] **Step 5: Commit** `Errors and warnings as message keys`.

### Task 6: Results, the area list and costs without text in the engine

**Files:**
- Modify: `src/engine/areas.ts` (remove `listRows`, `ListRow`), `src/engine/cost.ts`, `src/engine/format.ts` (remove `m2`, `zl`, `plN`; `parseNumber` and `round1` stay), `src/engine/shape.ts` (dimension labels → keys), `src/ui/resultText.ts`, `src/ui/NumberField.tsx`, `src/ui/ListView.tsx`, `src/ui/CostView.tsx`, `src/ui/ResultCards.tsx`, locale files
- Create: `src/ui/listRows.ts`
- Test: `src/engine/areas.test.ts`, `src/engine/format.test.ts`, `src/ui/resultText.test.ts`, `src/ui/ResultCards.test.tsx`, a new `src/ui/listRows.test.ts`

**Interfaces:**
- Consumes: `Fmt`, `useFmt` (task 2); `project.currency` (task 3).
- Produces:
  - `listRows(r: SurfaceReport, t: TFunction, f: Fmt): ListRow[]` in `src/ui/listRows.ts` (the same `ListRow` as today, text from `t`/`f`).
  - `costTable(r, p)` → `CostRow = { item: "tiles" | "glue" | "grout"; qty: number; unit: "packs" | "pcs" | "bags" | "packsChem"; m2?: number; kgPer?: number; unitPrice: number | null; value: number | null }`, `CostSection = { surface; rows; total; skipped; issues: Msg[] }` (without `title`).
  - `inputDims(kind)` returns `{ id, labelKey }` instead of a Polish label (keys `dims.width`, `dims.depth`, `dims.notchWidth`, …).
  - `resultText.ts`: each function gets `(t: TFunction, f: Fmt, …)`: `wasteHint(t, pattern)`, `packNote(t, f, tiles)`, `kgText(f, kg)`, `glueText(t, f, bags, kg)`, `groutText(t, f, packs, kg)`, `packsText(t, packs)`, `diffText(t, pcs, pct)`, `glueHint(t, f, a, b)`.
  - `NumberField`: display through `useFmt(...).num` (the language from i18n).
  - Plurals: keys `units.packs_*`, `units.bags_*`, `units.chemPacks_*`, `units.pcs` (PL: `_one/_few/_many`, EN: `_one/_other`).

- [ ] **Step 1: Move the tests** of `listRows` from `areas.test.ts` to `src/ui/listRows.test.ts` (with `t` and `makeFmt("pl","PLN")`, text expectations unchanged) and add one EN case: the net row for `defaultProject()` in EN has an `area` with a decimal point. In `format.test.ts` remove the `m2`/`zl`/`plN` tests (covered in `src/i18n/format.test.ts`). In `resultText.test.ts` add the `t`, `f` arguments; add `packsText(t, 5)` = `"5 paczek"` (PL) and `"5 packs"` (EN). `costTable`: a test on the numbers (`rows[0].qty`, `unitPrice`, `value`) for `defaultProject()`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `CostView` composes the quantity ("3 paczki · 4,29 m²", "5 worków po 25 kg") and the unit price (`f.unitPrice(v) + t("units.perM2")` etc.), the totals through `f.money`.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit` → PASS; `grep -rn "pl-PL" src` → none.
- [ ] **Step 5: Commit** `Results, area list and costs formatted in the UI per language and currency`.

### Task 7: Form texts

**Files:**
- Modify: `src/App.tsx`, `src/ui/RoomStep.tsx`, `src/ui/SurfaceStep.tsx`, `src/ui/WallsStep.tsx`, `src/ui/OpeningCard.tsx`, `src/ui/TilesStep.tsx`, `src/ui/LayoutOptions.tsx` (`RULE_LABELS` → `rules.*` keys), `src/ui/LookFields.tsx`, `src/ui/PhotoCrop.tsx`, `src/ui/HeightSuggest.tsx`, `src/ui/WallPicker.tsx`, `src/ui/PlanSketch.tsx`, `src/ui/Stage.tsx`, `src/ui/Step.tsx`, `src/ui/ShapeSchema.tsx`, `src/ui/Header.tsx`, `src/ui/contrast.ts`, locale files
- Test: existing UI tests (`panel`, `wallBlock`, `zone`, `startV`, `layoutOptions*`, `heightSuggest`)

**Interfaces:**
- Consumes: `useTranslation`, `useFmt`.
- Produces: keys in the areas `app.*`, `header.*`, `room.*`, `surface.*`, `walls.*`, `opening.*`, `tiles.*`, `rules.*`, `look.*`, `photo.*`, `stage.*`. `RULE_LABELS` replaced by a function `ruleLabel(t, id)` (the help uses it too).

- [ ] **Step 1: Run** `npx vitest run src/ui` and record the baseline (everything PASS).
- [ ] **Step 2: Replace** every visible text, `title`, `aria-label`, `placeholder` and `alt` with `t()`; the Polish text verbatim to `pl.js`, the English to `en.js`. The `aria-label` "Dane pomieszczenia" (room data) in `App` too.
- [ ] **Step 3: Run** `npx vitest run src/ui` → PASS with no change of the Polish expectations; `npx tsc --noEmit` → PASS.
- [ ] **Step 4: Commit** `Form texts moved to locale files`.

### Task 8: Help, diagrams and views

**Files:**
- Modify: `src/ui/help/HelpArticle.tsx`, `src/ui/help/diagrams.tsx`, `src/viz/FloorPlan.tsx`, `src/viz/WallElevation.tsx`, `src/viz/Scene3D.tsx`, `src/viz/scene/build.ts`, `src/viz/PieceLayers.tsx`, locale files
- Test: `src/ui/help/HelpArticle.test.tsx`, `src/ui/help/helpWiring.test.tsx`, `src/viz/WallElevation.test.tsx`

**Interfaces:**
- Consumes: `ruleLabel` (task 7), `Fmt`.
- Produces: keys `help.*`, `diagram.*`, `viz.*`. Paragraphs with `<b>` as a single key rendered through `<Trans i18nKey="…" components={{ b: <b /> }} />`. `scene/build.ts` (outside React) gets ready-made texts or `t` as a parameter.

- [ ] **Step 1: Add a test** in `HelpArticle.test.tsx`: after `i18n.changeLanguage("en")` the heading is "How we count tiles" (or the accepted translation), and the first `figcaption` contains a `<b>` element.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** The captions in SVG (`<text>`) and the `aria-label`s of the diagrams also through `t`; numbers through `Fmt`.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** `Help article, diagrams and views translated`.

### Task 9: Translation completeness and README

**Files:**
- Modify: `public/locales/en.js` (additions), `README.md`
- Create: `src/i18n/locales.test.ts`, `src/i18n/noPolishInEn.test.tsx`

**Interfaces:**
- Consumes: all keys from tasks 4–8.

- [ ] **Step 1: Write `src/i18n/locales.test.ts`:** for each file from `window.PLANNER_LOCALES`, the set of keys with the `_one/_few/_many/_other` endings stripped = the set from `pl`; a plural key in `en` has `_one` and `_other`, in `pl` `_one`, `_few`, `_many`; the set of `{{…}}` variables in each translation = the set in `pl` for that key; the set of `<…>` tags matches too.
- [ ] **Step 2: Write `src/i18n/noPolishInEn.test.tsx`** (`// @vitest-environment jsdom`): `i18n.changeLanguage("en")`, render `App` (the room and surface steps open, every `Stage` view: list, costs, wall, floor; Scene3D can be skipped or mocked as in the existing tests) and `HelpArticle`. Check `textContent` and all `aria-label`, `title`, `placeholder`, `alt`: no `/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/` and none of the words `/\b(Razem|netto|szt\.|Prosto|okno|drzwi|strefa|Ściana|paczk)/`.
- [ ] **Step 3: Run** → FAIL on the missing translations; complete `en.js` in simple, natural English (a tone like the Polish original) and repeat until PASS.
- [ ] **Step 4: README:** a "Translations" section (the files `public/locales/` and `dist/locales/`, fixing a text in a finished `dist/` without rebuilding, adding a language: copy `en.js` to `<code>.js`, change `name` and the texts, add `<script src="./locales/<code>.js">` in `index.html`), a corrected "Running without a server" section (the whole `dist/` directory has to be kept together), a mention of the language and currency settings.
- [ ] **Step 5: Run** `npx vitest run`, `npx tsc --noEmit`, `npm run build`; open `dist/index.html` through `file://`, switch to English and SEK, check the costs and the help.
- [ ] **Step 6: Commit** `Complete English translation, locale consistency tests, README`.
