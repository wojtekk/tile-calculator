// Translator notes (English):
// - This file is the English UI translation. Translate only the string values on
//   the right-hand side. Do not change the keys, the {{placeholders}} or the
//   <b>...</b> tags.
// - Plural forms use i18next suffixes (_one, _few, _many, _other).
// - To add a language: copy this file to locales/<code>.js (for example de.js),
//   change the code in the last line below, translate the values, and add
//   <script src="./locales/<code>.js"></script> to index.html next to the
//   other locale scripts.
window.PLANNER_LOCALES = window.PLANNER_LOCALES || {};
window.PLANNER_LOCALES.en = {
  name: "English",
  translation: {
    "app.title": "Tile Planner",
    "settings.title": "Settings",
    "settings.language": "Language",
    "settings.currency": "Currency",
    "errors.dimPositive": "The dimension must be greater than zero.",
    "errors.nonNegative": "The value cannot be negative.",
    "errors.notchSmaller": "The notch must be smaller than the outline.",
    "errors.stemInBeam": "The stem must fit within the beam.",
    "errors.tileHeightAboveRoom": "The tile height cannot exceed the room height.",
    "errors.openingOutside": "The opening extends beyond the wall.",
    "errors.zoneAboveRoom": "The zone extends above the room height.",
    "errors.openingsOverlap": "The openings on this wall overlap.",
    "errors.herringboneRect": "Herringbone needs a rectangular tile.",
    "errors.notAProject": "This is not a Tile Planner project file.",
    "errors.newerVersion": "The file comes from a newer version of the app (version {{version}}).",
    "errors.storageQuota": "The project does not fit in the browser storage. Export it to a JSON file or upload a smaller tile photo.",
    "errors.storageFailed": "Could not save the project in the browser storage. Export it to a JSON file.",
    "errors.readFailed": "Could not read the file.",
    "errors.fixDimensions": "Fix the room dimensions to see the wall.",
    "prompts.newProject": "Start a new project? The current one will be replaced with the default.",
    "results.narrowStrips": "Narrow strips at the edge ({{count}}). Try changing the starting point.",
  },
};
