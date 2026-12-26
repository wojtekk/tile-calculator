# Tile Planner

A local browser app for calculating tiles. For a rectangular, L-shaped or T-shaped room it calculates the walls and the floor separately: area in m², number of tiles and boxes, adhesive, grout and cost. It shows wall and floor plans and a 3D view.

## Requirements

- Node.js and npm (only for development, tests and building). `package.json` does not pin a Node version (no `engines` field).
- A browser with WebGL support (3D view).

## Commands

```
npm install     # install dependencies
npm run dev     # development server (Vite)
npm test        # tests (Vitest)
npm run build   # dist/: index.html, script, styles and locales/
```

## Running without a server

`npm run build` writes a few static files to `dist/`: `index.html`, the script and stylesheet in `assets/`, and the language files in `locales/`. Open `index.html` with a double click; no server is needed. Keep the whole `dist/` folder together (move or send it as a whole, not just `index.html`), because the page loads the other files from neighbouring paths.

## Language and currency

The cogwheel icon in the header opens the settings: **language** (Polski, English) and **currency** (PLN, EUR, USD, GBP, SEK, NOK, DKK, CHF, CZK). The app starts in English. A language picked by hand is remembered in `localStorage` under the key `planner-plytek/lang`. It is not saved in the project or in the export. The currency is saved in the project; a new project picks it from the browser's language. Changing the currency does not convert prices, it only changes their label. **New project** keeps the current currency and takes its default prices.

## Translations

The interface texts are in `public/locales/<code>.js` (`pl.js`, `en.js`). After a build they are copied to `dist/locales/` under the same names, without a hash. Each file is a plain script that registers itself in `window.PLANNER_LOCALES`.

- **Fixing a text in a built `dist/`:** open `dist/locales/pl.js` or `en.js` in an editor, change the text on the right-hand side of the key and reload the page. No rebuild is needed. Do not change the keys, the `{{...}}` variables or the `<b>...</b>` tags.
- **Adding a language:** copy `en.js` to `<code>.js` (e.g. `de.js`), change the code in the last header line (`window.PLANNER_LOCALES.<code>`), the `name` field and the texts, then add `<script src="./locales/<code>.js"></script>` next to the other language scripts: in `dist/index.html` when working in a built `dist/`; in `index.html` in the source project (and rebuild). Plurals use the suffixes `_one`, `_few`, `_many`, `_other` (English needs `_one` and `_other`, Polish `_one`, `_few`, `_many`). A missing key is shown in English.
- **Tests:** `npm test` checks that every language has the same keys, variables and tags as Polish, and that the English interface contains no Polish text.

## Where data is stored

The project is saved automatically in the browser's `localStorage` under the key `planner-plytek/project`. The **Export** and **Import** buttons save the project to a JSON file and load it back. **New project** restores the defaults.
