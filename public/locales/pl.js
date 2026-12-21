// Translator notes (English):
// - This file is the Polish UI translation. Translate only the string values on
//   the right-hand side. Do not change the keys, the {{placeholders}} or the
//   <b>...</b> tags.
// - Plural forms use i18next suffixes (_one, _few, _many, _other).
// - To add a language: copy this file to locales/<code>.js (for example de.js),
//   change the code in the last line below, translate the values, and add
//   <script src="./locales/<code>.js"></script> to index.html next to the
//   other locale scripts.
window.PLANNER_LOCALES = window.PLANNER_LOCALES || {};
window.PLANNER_LOCALES.pl = {
  name: "Polski",
  translation: {
    "app.title": "Planner płytek",
    "settings.title": "Ustawienia",
    "settings.language": "Język",
    "settings.currency": "Waluta",
    "errors.dimPositive": "Wymiar musi być większy od zera.",
    "errors.nonNegative": "Wartość nie może być ujemna.",
    "errors.notchSmaller": "Wcięcie musi być mniejsze od obrysu.",
    "errors.stemInBeam": "Trzon musi mieścić się w belce.",
    "errors.tileHeightAboveRoom": "Wysokość płytek nie może przekraczać wysokości pomieszczenia.",
    "errors.openingOutside": "Otwór wychodzi poza ścianę.",
    "errors.zoneAboveRoom": "Strefa wychodzi ponad wysokość pomieszczenia.",
    "errors.openingsOverlap": "Otwory na tej ścianie nachodzą na siebie.",
    "errors.herringboneRect": "Jodełka wymaga płytki prostokątnej.",
    "errors.notAProject": "To nie jest plik projektu Plannera płytek.",
    "errors.newerVersion": "Plik pochodzi z nowszej wersji aplikacji (wersja {{version}}).",
    "errors.storageQuota": "Projekt nie mieści się w pamięci przeglądarki. Wyeksportuj go do pliku JSON albo wgraj mniejsze zdjęcie płytki.",
    "errors.storageFailed": "Nie udało się zapisać projektu w pamięci przeglądarki. Wyeksportuj go do pliku JSON.",
    "errors.readFailed": "Nie udało się odczytać pliku.",
    "errors.fixDimensions": "Popraw wymiary pomieszczenia, żeby zobaczyć ścianę.",
    "prompts.newProject": "Zacząć nowy projekt? Obecny zostanie zastąpiony domyślnym.",
    "results.narrowStrips": "Wąskie paski przy krawędzi ({{count}}). Spróbuj zmienić punkt startowy.",
  },
};
