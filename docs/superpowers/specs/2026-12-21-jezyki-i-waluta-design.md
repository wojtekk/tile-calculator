# Języki (PL/EN) i waluta w ustawieniach

## Po co
Aplikacja ma służyć także użytkownikom spoza Polski. Dziś każdy tekst jest po polsku, liczby mają polski format, a ceny są zawsze w złotych. Cel: cały interfejs po polsku i po angielsku, język wykrywany z przeglądarki, waluta wybierana do projektu, a teksty w osobnych plikach, które da się przetłumaczyć na kolejny język bez narzędzi programistycznych i bez przebudowy aplikacji.

## Cele
- Wszystkie widoczne teksty w dwóch językach: etykiety, przyciski, komunikaty błędów, wyniki, koszty, artykuł pomocy, napisy na diagramach SVG, podpowiedzi (`title`), opisy dla czytników ekranu (`aria-label`), tytuł karty i atrybut `lang` dokumentu.
- Język wykrywany z ustawień przeglądarki, z możliwością ręcznej zmiany, która jest zapamiętana.
- Waluta zapisana w projekcie, wybierana spośród kilku popularnych, z domyślnymi cenami dla każdej waluty.
- Jedno miejsce zmiany obu ustawień: ikona koła zębatego w nagłówku i panel pod nią.
- Zbudowana aplikacja (`dist/`) to kilka statycznych plików, w tym `locales/<kod>.js`. Działa po dwukliku `dist/index.html` (`file://`), bez serwera. Plik językowy można edytować albo dodać w gotowym `dist/`.

## Nie-cele
- Brak przeliczania kursów walut. Zmiana waluty zmienia tylko symbol, wpisane liczby zostają.
- Brak jednostek imperialnych. Wymiary zostają w cm, powierzchnie w m², kg bez zmian.
- Brak innych języków niż PL i EN w tej zmianie (ale dodanie kolejnego ma być proste).
- Brak tłumaczenia nazwy pliku eksportu (`planner-plytek.json`) i identyfikatora `app` w JSON.

## Anty-cele (porażka, nawet jeśli „działa”)
- `dist/index.html` otwarty dwuklikiem nie startuje (biała strona).
- Tłumacz musi uruchomić Node.js albo przebudować projekt, żeby poprawić tekst.
- Jakikolwiek tekst w interfejsie zostaje po polsku po przełączeniu na EN (pominięty komunikat, napis na diagramie, `aria-label`).
- Projekt zapisany przed tą zmianą nie wczytuje się albo zmienia wartości.

## Podejścia (wybór: i18next)
1. **Własny mały moduł `t()` + `Intl.PluralRules`.** Zero zależności, pełna kontrola. Wada: nasz kod do utrzymania.
2. **i18next + react-i18next + i18next-browser-languagedetector (wybrane).** Dojrzałe, aktywnie rozwijane (wydania XII 2026), react-i18next wspiera React 19. Liczba mnoga przez `Intl.PluralRules` (klucze `_one/_few/_many/_other`), interpolacja `{{x}}`, gotowe wykrywanie języka i zapamiętywanie w `localStorage`. Tłumaczenia podawane wprost z obiektu w pamięci, więc nie potrzeba serwera ani wtyczki HTTP. Koszt: kilkadziesiąt KB w paczce, niewiele przy three.js.
3. **react-intl (FormatJS, ICU).** Standard branżowy, ale cięższy i trudniejszy zapis dla tłumacza-amatora.

Odrzucone: Lingui (kompiluje katalogi przy budowaniu, więc edycja `dist/locales` nie działa), rosetta (bez liczby mnogiej i Reacta, nierozwijana od 2022), typesafe-i18n (generator, brak aktywnego rozwoju).

Budowanie: wybrano katalog `dist/` z kilkoma plikami zamiast jednego `index.html` z wszystkim w środku, żeby pliki językowe były edytowalne po zbudowaniu.

## Zachowanie dla użytkownika

### Ikona ustawień i panel
```
Planner płytek            [⇩] [⇧] [＋] [?] [⚙]
                                    ┌────────────────────────┐
                                    │ Ustawienia             │
                                    │ Język                  │
                                    │ [ Polski          ▾ ]  │
                                    │ Waluta                 │
                                    │ [ PLN – złoty     ▾ ]  │
                                    └────────────────────────┘
```
- Ikona koła zębatego w nagłówku, jako ostatni przycisk po „Pomoc”, w tym samym stylu (`button.tool`, `title` i `aria-label` „Ustawienia”, `aria-expanded`).
- Kliknięcie otwiera panel pod ikoną (wyrównany do prawej krawędzi). Zamyka go: ponowne kliknięcie ikony, kliknięcie poza panelem, Esc. Po zamknięciu klawiszem Esc fokus wraca na ikonę.
- Dwa natywne pola `<select>` z etykietami: „Język” i „Waluta”. Zmiana działa od razu, bez „Zapisz”.
- Lista języków: nazwa w języku własnym („Polski”, „English”), wzięta z pliku językowego (pole `name`). Kolejność: tak jak pliki są wczytane w `index.html`.
- Lista walut: „KOD – nazwa”, nazwa w bieżącym języku interfejsu z `Intl.DisplayNames(lang, { type: "currency" })` (nie trzeba jej tłumaczyć w plikach językowych).

### Język
- Kolejność rozstrzygania: zapamiętany ręczny wybór → pierwszy język z `navigator.languages`, dla którego jest plik (porównanie po podstawowym kodzie: `en-GB` → `en`) → angielski.
- Zapamiętywany jest tylko **ręczny** wybór (klucz `localStorage` `planner-plytek/lang`). Wykryty automatycznie język nie jest zapisywany, żeby zmiana języka przeglądarki nadal działała, dopóki użytkownik sam nie wybierze.
- Język nie trafia do projektu ani do eksportu JSON.
- Przy zmianie języka: `document.documentElement.lang` i `document.title` się aktualizują.
- Liczby formatowane według języka interfejsu: PL „19,89”, EN „19.89”. Pola liczbowe już przyjmują przecinek i kropkę (`parseNumber`), to zostaje.

### Waluta
- Dostępne waluty: PLN, EUR, USD, GBP, SEK, NOK, DKK, CHF, CZK (lista w jednym pliku konfiguracyjnym, łatwa do rozszerzenia).
- Waluta jest polem projektu (`project.currency`, kod ISO 4217). Zapisuje się w `localStorage` i w eksporcie JSON. Zmienia się ją tylko w panelu ustawień (brak pola w sekcji kosztów).
- Projekt bez pola `currency` (zapisany przed zmianą) wczytuje się jako PLN. Wersja schematu zostaje `1`, pole jest opcjonalne przy odczycie.
- Domyślna waluta pierwszego projektu (gdy w przeglądarce nie ma zapisanego projektu): region z pierwszego języka przeglądarki (`new Intl.Locale(tag).maximize().region`, więc `pl` → PL, `en` → US, `sv` → SE) → mapa region→waluta → EUR, gdy region nie ma waluty z listy (np. kraje strefy euro mapują się na EUR, reszta świata też na EUR).
- „Nowy projekt” zachowuje bieżącą walutę (użytkownik już ją wybrał) i wstawia domyślne ceny tej waluty.
- Każda waluta ma domyślne ceny: płytki za m², worek kleju, opakowanie fugi. Trafiają tylko do nowych projektów. Zmiana waluty w panelu **nie** zmienia wpisanych cen.
- Kwoty i ceny jednostkowe formatowane przez `Intl.NumberFormat(lang, { style: "currency", currency })` (sumy bez groszy, jak dziś; ceny jednostkowe z miejscami po przecinku tylko jeśli są). Jednostka po ukośniku z pliku językowego: „/m²”, „/worek” / „/bag”, „/op.” / „/pack”.

## Pliki językowe
- Źródło: `public/locales/pl.js`, `public/locales/en.js`. Vite kopiuje `public/` bez zmian do `dist/locales/`.
- Format (zwykły skrypt, nie moduł, nie JSON, bo `file://` blokuje `fetch` i moduły):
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
- Klucze płaskie, z kropką jako separatorem obszaru (`header.*`, `room.*`, `walls.*`, `tiles.*`, `results.*`, `cost.*`, `help.*`, `errors.*`, `diagram.*`, …). Polski plik jest wzorcem.
- `index.html` ładuje pliki językowe zwykłymi `<script src="./locales/pl.js">` przed skryptem aplikacji. Dodanie języka = nowy plik w `locales/` + jedna linia `<script>` w `index.html` (także w gotowym `dist/index.html`). Lista dostępnych języków to klucze `window.PLANNER_LOCALES`.
- Na górze każdego pliku krótki komentarz po angielsku dla tłumacza: co tłumaczyć, czego nie ruszać (`{{…}}`, klucze, końcówki `_one/_few/_many/_other`), jak dodać język.
- Brakujący klucz w języku innym niż PL: i18next pokazuje tekst z angielskiego (`fallbackLng: "en"`), a w trybie deweloperskim zapisuje ostrzeżenie w konsoli.

## Kod

### Część licząca bez tekstów
`src/engine` przestaje zwracać zdania do wyświetlenia. Zwraca klucze i wartości, a tekst składa UI:
- `Issue.message: string` → `Issue.msg: { key: string; params?: Record<string, string | number> }` (`validate.ts` i każde inne miejsce tworzące `Issue`).
- `cost.ts`: `label` i `title` stają się kluczami/identyfikatorami (`"tiles" | "glue" | "grout"`, `surface`), a `qty` i `price` stają się liczbami (ilość, jednostka, cena). Tekst „3 worki po 25 kg”, „120 zł/m²” składa UI.
- `areas.ts` i `results.ts`: wiersze z nazwami („− drzwi”, „+ ościeże (okno)”) i rozmiarami jako dane (`kind`, `openingType`, liczby), formatowane w UI.
- `format.ts`: `m2()`, `zl()`, `plN()` znikają z engine albo dostają parametr języka. `plN` zastępuje liczba mnoga i18next. `zl` zastępuje formatowanie walutowe.
- Pozostałe polskie teksty w `engine`, `state` (`storage.ts`: „To nie jest plik projektu…”, „nowszej wersji…”, komunikaty zapisu w `useProject.ts`) i `viz` (`FloorPlan`, `WallElevation`, `Scene3D`, `scene/build.ts`, `PieceLayers`) idą tą samą drogą: klucz + parametry.

### Inicjalizacja i18next
- `src/i18n/index.ts`: czyta `window.PLANNER_LOCALES`, buduje `resources`, `supportedLngs` = jego klucze, `fallbackLng: "en"`, `load: "languageOnly"`, `nonExplicitSupportedLngs: true`, `interpolation.escapeValue: false` (React sam escapuje). Detektor: `order: ["localStorage", "navigator"]`, `lookupLocalStorage: "planner-plytek/lang"`, `caches: []`. Zapis do `localStorage` robi tylko panel ustawień przy ręcznej zmianie.
- Typy: deklaracja `window.PLANNER_LOCALES` w `src/i18n/types.d.ts`.
- Komponenty: `useTranslation()` i `t(key, params)`. Funkcje pomocnicze formatujące (liczby, waluta, m²) w `src/i18n/format.ts`, biorą język z `i18n.language`.

### Waluta
- `src/config/currencies.ts`: lista walut z domyślnymi cenami i mapą region→waluta.
- `Project.currency?: string`; `parseProject` przyjmuje kod z listy. Brak pola i nieznany kod zamienia na `"PLN"`, a projektu nie odrzuca, żeby plik z nowszej wersji z dłuższą listą walut dalej się wczytał.
- `defaultProject(currency)` wstawia ceny z tabeli waluty. Reducer dostaje akcję zmiany waluty.

### Nowe komponenty
- `src/ui/SettingsMenu.tsx`: ikona, panel, dwa pola wyboru. Ikona koła zębatego w `src/ui/icons.tsx`, w stylu pozostałych.

### Budowanie
- Usunięta wtyczka `vite-plugin-singlefile` (zależność też).
- Kod aplikacji budowany jako klasyczny skrypt (format IIFE, jeden plik JS, bez dzielenia na kawałki), CSS jako osobny plik. Wynik: `dist/index.html`, `dist/assets/*.js`, `dist/assets/*.css`, `dist/locales/*.js`.
- `dist/index.html` nie może mieć `type="module"` ani `crossorigin` na tagu skryptu aplikacji (na `file://` oba powodują blokadę). Skrypt aplikacji ładowany z `defer` albo na końcu `<body>`, po plikach językowych. Wymaga to małej wtyczki Vite przerabiającej wygenerowany HTML (albo równoważnego rozwiązania).
- Nazwy plików w `assets/` mogą zawierać hash. Nazwy w `locales/` bez hasha (tłumacz musi je znaleźć).
- `npm run dev` działa jak dziś; pliki językowe serwowane z `public/locales/`.
- README: nowa sekcja „Tłumaczenia” (gdzie leżą pliki, jak poprawić tekst w `dist/`, jak dodać język) i poprawiona sekcja „Uruchomienie bez serwera” (cały katalog `dist/` trzeba trzymać razem).

## Testy
- Konfiguracja Vitest ładuje `public/locales/*.js` (plik setup) i ustawia język `pl` przed każdym testem. Istniejące testy sprawdzające polskie teksty działają bez zmian treści (zmieniają się tylko tam, gdzie zmienia się kształt danych z `engine`).
- Test zgodności: każdy plik językowy ma dokładnie te same klucze co `pl.js`, z uwzględnieniem form liczby mnogiej (EN: `_one`/`_other`, PL: `_one`/`_few`/`_many`, opcjonalnie `_other`), oraz te same zmienne `{{…}}` w każdym tłumaczeniu.
- Test „brak polskiego w EN”: render głównych widoków i pomocy po angielsku i sprawdzenie, że w tekście ani w `aria-label`/`title` nie ma polskich znaków diakrytycznych.
- Wykrywanie języka: `navigator.languages` = `["de-DE", "pl"]` → PL; `["fr"]` → EN; zapisany wybór ma pierwszeństwo.
- Waluta: wczytanie projektu bez `currency` → PLN; zmiana waluty nie zmienia cen; region → waluta (`en-GB` → GBP, `en` → USD, `fr-FR` → EUR, `pl` → PLN).
- Panel ustawień: otwieranie, zamykanie (klik poza, Esc, fokus wraca), zmiana języka zmienia teksty, zmiana waluty zmienia symbol w kosztach.
- Budowanie: po `npm run build` w `dist/` są `index.html`, `locales/pl.js`, `locales/en.js`, a `index.html` nie zawiera `type="module"` ani `crossorigin`. Ręczna kontrola: otwarcie `dist/index.html` dwuklikiem w przeglądarce, przełączenie języka i waluty.

## Decyzje autora projektu (do sprawdzenia przy czytaniu)
- **Angielska nazwa aplikacji: „Tile Planner”** (nagłówek i `document.title`).
- **Waluta i język mogą pochodzić z różnych języków przeglądarki.** Waluta bierze region z *pierwszego* języka przeglądarki, język interfejsu to pierwszy, dla którego jest plik. Dla `["de-DE", "pl"]` wychodzi interfejs PL i EUR. To zamierzone: region mówi o kraju, w którym ktoś kupuje płytki.
- **Wyróżnienia w tekstach pomocy** (`<b>…</b>`) zostają w tłumaczeniach jako znaczniki w treści, renderowane przez `<Trans>` z react-i18next (np. `"<b>Z powierzchni.</b> Dzielimy…"`). Tłumacz widzi zdanie w całości i sam decyduje, co wyróżnić.
- Nowy projekt zachowuje bieżącą walutę, a nieznany kod waluty w pliku zamienia się na PLN (opisane wyżej).

## Pozostawione wykonawcy
- Dokładne nazwy kluczy i podział na obszary, w ramach opisanego schematu.
- Tłumaczenie angielskie wszystkich tekstów (w tym artykułu pomocy), naturalnym, prostym językiem, tak jak polski oryginał.
- Domyślne ceny dla walut (orientacyjne, rzędu dzisiejszych 120 zł/m², 70 zł za worek, 35 zł za fugę, przeliczone i zaokrąglone do „ładnych” kwot).
- Wygląd ikony i panelu, w stylu istniejących przycisków i okna pomocy.
- Sposób przeróbki HTML przy budowaniu i dokładna konfiguracja formatu IIFE w Vite 8.
- Kolejność prac (np. najpierw build i i18next, potem przenoszenie tekstów plik po pliku).
