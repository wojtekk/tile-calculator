# Languages (PL/EN) and currency in settings

## Why
The app should also serve users outside Poland. Today every text is in Polish, numbers use the Polish format, and prices are always in zloty. Goal: the whole interface in Polish and English, the language detected from the browser, the currency chosen per project, and the texts in separate files that can be translated into another language without developer tools and without rebuilding the app.

## Goals
- All visible texts in two languages: labels, buttons, error messages, results, costs, the help article, captions on SVG diagrams, tooltips (`title`), descriptions for screen readers (`aria-label`), the tab title and the `lang` attribute of the document.
- Language detected from the browser settings, with a manual override that is remembered.
- Currency stored in the project, chosen from a few popular ones, with default prices for each currency.
- One place to change both settings: a cogwheel icon in the header and a panel under it.
- The built app (`dist/`) is a few static files, including `locales/<code>.js`. It works after a double click on `dist/index.html` (`file://`), without a server. A language file can be edited or added in a finished `dist/`.

## Non-goals
- No currency conversion. Changing the currency changes only the symbol; the entered numbers stay.
- No imperial units. Dimensions stay in cm, areas in m², kg unchanged.
- No languages other than PL and EN in this change (but adding another should be easy).
- No translation of the export file name (`planner-plytek.json`) and of the `app` identifier in the JSON.

## Anti-goals (failure, even if it "works")
- `dist/index.html` opened with a double click does not start (white page).
- A translator has to run Node.js or rebuild the project to fix a text.
- Any text in the interface stays in Polish after switching to EN (a missed message, a diagram caption, an `aria-label`).
- A project saved before this change does not load or changes its values.

## Approaches (choice: i18next)
1. **A small own `t()` module + `Intl.PluralRules`.** Zero dependencies, full control. Downside: our code to maintain.
2. **i18next + react-i18next + i18next-browser-languagedetector (chosen).** Mature, actively developed (releases in December 2026), react-i18next supports React 19. Plurals through `Intl.PluralRules` (keys `_one/_few/_many/_other`), `{{x}}` interpolation, ready-made language detection and remembering in `localStorage`. Translations are supplied directly from an in-memory object, so no server or HTTP plugin is needed. Cost: a few dozen KB in the bundle, little next to three.js.
3. **react-intl (FormatJS, ICU).** An industry standard, but heavier and a harder syntax for an amateur translator.

Rejected: Lingui (compiles catalogues at build time, so editing `dist/locales` does not work), rosetta (no plurals and no React, not developed since 2022), typesafe-i18n (a generator, no active development).

Build: a `dist/` directory with a few files was chosen instead of a single `index.html` with everything inside, so that the language files are editable after the build.

## User-facing behaviour

### Settings icon and panel
```
Tile Planner              [⇩] [⇧] [＋] [?] [⚙]
                                    ┌────────────────────────┐
                                    │ Settings               │
                                    │ Language               │
                                    │ [ English         ▾ ]  │
                                    │ Currency               │
                                    │ [ PLN – Polish zloty ▾ ]│
                                    └────────────────────────┘
```
- A cogwheel icon in the header, as the last button after "Help", in the same style (`button.tool`, `title` and `aria-label` "Settings", `aria-expanded`).
- A click opens a panel under the icon (aligned to the right edge). It is closed by clicking the icon again, clicking outside the panel, or Esc. After closing with Esc the focus returns to the icon.
- Two native `<select>` fields with labels: "Language" and "Currency". A change takes effect at once, with no "Save".
- The language list: the name in its own language ("Polski", "English"), taken from the language file (the `name` field). Order: as the files are loaded in `index.html`.
- The currency list: "CODE – name", the name in the current interface language from `Intl.DisplayNames(lang, { type: "currency" })` (it does not need to be translated in the language files).

### Language
- Resolution order: remembered manual choice → the first language from `navigator.languages` that has a file (compared by the base code: `en-GB` → `en`) → English.
- Only the **manual** choice is remembered (`localStorage` key `planner-plytek/lang`). A language detected automatically is not stored, so that a change of the browser language keeps working until the user chooses themselves.
- The language does not go into the project or the JSON export.
- On a language change: `document.documentElement.lang` and `document.title` are updated.
- Numbers are formatted according to the interface language: PL "19,89", EN "19.89". Number fields already accept both comma and dot (`parseNumber`); that stays.

### Currency
- Available currencies: PLN, EUR, USD, GBP, SEK, NOK, DKK, CHF, CZK (the list is in one configuration file, easy to extend).
- The currency is a project field (`project.currency`, ISO 4217 code). It is saved in `localStorage` and in the JSON export. It is changed only in the settings panel (no field in the costs section).
- A project without the `currency` field (saved before the change) loads as PLN. The schema version stays `1`; the field is optional on read.
- The default currency of the first project (when the browser has no saved project): the region of the first browser language (`new Intl.Locale(tag).maximize().region`, so `pl` → PL, `en` → US, `sv` → SE) → the region→currency map → EUR when the region has no currency on the list (e.g. eurozone countries map to EUR, and so does the rest of the world).
- "New project" keeps the current currency (the user has already chosen it) and inserts the default prices of that currency.
- Each currency has default prices: tiles per m², an adhesive bag, a grout pack. They go only into new projects. Changing the currency in the panel does **not** change the entered prices.
- Amounts and unit prices are formatted with `Intl.NumberFormat(lang, { style: "currency", currency })` (totals without cents, as today; unit prices with decimal places only if present). The unit after the slash comes from the language file: "/m²", "/worek" / "/bag", "/op." / "/pack".

## Language files
- Source: `public/locales/pl.js`, `public/locales/en.js`. Vite copies `public/` unchanged to `dist/locales/`.
- Format (a plain script, not a module, not JSON, because `file://` blocks `fetch` and modules):
  ```js
  window.PLANNER_LOCALES = window.PLANNER_LOCALES || {};
  window.PLANNER_LOCALES.pl = {
    name: "Polski",
    translation: {
      "header.settings": "Ustawienia",
      "cost.bags_one": "{{count}} worek",
      "cost.bags_few": "{{count}} worki",
      "cost.bags_many": "{{count}} worków",
    },
  };
  ```
- Flat keys, with a dot as the area separator (`header.*`, `room.*`, `walls.*`, `tiles.*`, `results.*`, `cost.*`, `help.*`, `errors.*`, `diagram.*`, …). The Polish file is the template.
- `index.html` loads the language files with plain `<script src="./locales/pl.js">` tags before the app script. Adding a language = a new file in `locales/` + one `<script>` line in `index.html` (also in a finished `dist/index.html`). The list of available languages is the keys of `window.PLANNER_LOCALES`.
- At the top of each file a short comment in English for the translator: what to translate, what not to touch (`{{…}}`, keys, the `_one/_few/_many/_other` endings), how to add a language.
- A missing key in a language other than PL: i18next shows the text from English (`fallbackLng: "en"`), and in development mode logs a warning to the console.

## Code

### Calculation part without texts
`src/engine` stops returning sentences to display. It returns keys and values, and the UI composes the text:
- `Issue.message: string` → `Issue.msg: { key: string; params?: Record<string, string | number> }` (`validate.ts` and every other place that creates an `Issue`).
- `cost.ts`: `label` and `title` become keys/identifiers (`"tiles" | "glue" | "grout"`, `surface`), and `qty` and `price` become numbers (quantity, unit, price). Text such as "3 bags of 25 kg" or "120 zł/m²" is composed by the UI.
- `areas.ts` and `results.ts`: rows with names ("− door", "+ reveal (window)") and sizes as data (`kind`, `openingType`, numbers), formatted in the UI.
- `format.ts`: `m2()`, `zl()`, `plN()` disappear from the engine or get a language parameter. `plN` is replaced by i18next plurals. `zl` is replaced by currency formatting.
- The remaining Polish texts in `engine`, `state` (`storage.ts`: "This is not a project file…", "newer version…", the save messages in `useProject.ts`) and `viz` (`FloorPlan`, `WallElevation`, `Scene3D`, `scene/build.ts`, `PieceLayers`) go the same way: key + parameters.

### i18next initialisation
- `src/i18n/index.ts`: reads `window.PLANNER_LOCALES`, builds `resources`, `supportedLngs` = its keys, `fallbackLng: "en"`, `load: "languageOnly"`, `nonExplicitSupportedLngs: true`, `interpolation.escapeValue: false` (React escapes itself). Detector: `order: ["localStorage", "navigator"]`, `lookupLocalStorage: "planner-plytek/lang"`, `caches: []`. Only the settings panel writes to `localStorage`, on a manual change.
- Types: a `window.PLANNER_LOCALES` declaration in `src/i18n/types.d.ts`.
- Components: `useTranslation()` and `t(key, params)`. Helper formatting functions (numbers, currency, m²) in `src/i18n/format.ts`, taking the language from `i18n.language`.

### Currency
- `src/config/currencies.ts`: the currency list with default prices and the region→currency map.
- `Project.currency?: string`; `parseProject` accepts a code from the list. A missing field or an unknown code becomes `"PLN"` and the project is not rejected, so that a file from a newer version with a longer currency list still loads.
- `defaultProject(currency)` inserts the prices from the currency's table. The reducer gets a change-currency action.

### New components
- `src/ui/SettingsMenu.tsx`: the icon, the panel, two select fields. The cogwheel icon in `src/ui/icons.tsx`, in the style of the others.

### Build
- The `vite-plugin-singlefile` plugin is removed (and the dependency too).
- The app code is built as a classic script (IIFE format, one JS file, no chunk splitting), CSS as a separate file. Result: `dist/index.html`, `dist/assets/*.js`, `dist/assets/*.css`, `dist/locales/*.js`.
- `dist/index.html` must not have `type="module"` or `crossorigin` on the app script tag (on `file://` both cause a block). The app script is loaded with `defer` or at the end of `<body>`, after the language files. This needs a small Vite plugin that rewrites the generated HTML (or an equivalent solution).
- File names in `assets/` may contain a hash. Names in `locales/` have no hash (a translator has to find them).
- `npm run dev` works as today; language files are served from `public/locales/`.
- README: a new "Translations" section (where the files are, how to fix a text in `dist/`, how to add a language) and a corrected "Running without a server" section (the whole `dist/` directory has to be kept together).

## Tests
- The Vitest configuration loads `public/locales/*.js` (a setup file) and sets the language to `pl` before each test. Existing tests that check Polish texts work with no change of content (they change only where the shape of the `engine` data changes).
- Consistency test: every language file has exactly the same keys as `pl.js`, taking plural forms into account (EN: `_one`/`_other`, PL: `_one`/`_few`/`_many`, optionally `_other`), and the same `{{…}}` variables in every translation.
- A "no Polish in EN" test: render the main views and the help in English and check that neither the text nor `aria-label`/`title` contains Polish diacritics.
- Language detection: `navigator.languages` = `["de-DE", "pl"]` → PL; `["fr"]` → EN; a stored choice takes precedence.
- Currency: loading a project without `currency` → PLN; changing the currency does not change the prices; region → currency (`en-GB` → GBP, `en` → USD, `fr-FR` → EUR, `pl` → PLN).
- Settings panel: opening, closing (click outside, Esc, focus returns), changing the language changes the texts, changing the currency changes the symbol in the costs.
- Build: after `npm run build`, `dist/` contains `index.html`, `locales/pl.js`, `locales/en.js`, and `index.html` has no `type="module"` or `crossorigin`. Manual check: open `dist/index.html` with a double click in the browser, switch the language and the currency.

## Decisions of the design author (to check when reading)
- **English app name: "Tile Planner"** (header and `document.title`).
- **Currency and language may come from different browser languages.** The currency takes its region from the *first* browser language, the interface language is the first one that has a file. For `["de-DE", "pl"]` this gives a PL interface and EUR. That is intended: the region tells the country in which someone buys tiles.
- **Emphasis in help texts** (`<b>…</b>`) stays in the translations as markup inside the text, rendered by `<Trans>` from react-i18next (e.g. `"<b>Z powierzchni.</b> Dzielimy…"`). The translator sees the whole sentence and decides what to emphasise.
- A new project keeps the current currency, and an unknown currency code in a file becomes PLN (described above).

## Left to the implementer
- The exact key names and the split into areas, within the described scheme.
- The English translation of all texts (including the help article), in natural, plain language, like the Polish original.
- Default prices for the currencies (indicative, of the order of today's 120 zł/m², 70 zł per bag, 35 zł for grout, converted and rounded to "nice" amounts).
- The look of the icon and the panel, in the style of the existing buttons and the help window.
- How the HTML is rewritten at build time and the exact IIFE format configuration in Vite 8.
- The order of work (e.g. first the build and i18next, then moving the texts file by file).
