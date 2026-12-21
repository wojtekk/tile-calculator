# Planner płytek

Lokalna aplikacja w przeglądarce do liczenia płytek. Dla pomieszczenia w kształcie prostokąta, litery L albo litery T liczy osobno ściany i podłogę: powierzchnię w m², liczbę sztuk i paczek, klej, fugę oraz koszt. Pokazuje rzuty ścian i podłogi oraz widok 3D.

## Wymagania

- Node.js i npm (tylko do uruchomienia deweloperskiego, testów i budowania). Plik `package.json` nie określa wersji Node (brak pola `engines`).
- Przeglądarka z obsługą WebGL (widok 3D).

## Polecenia

```
npm install     # instalacja zależności
npm run dev     # serwer deweloperski (Vite)
npm test        # testy (Vitest)
npm run build   # dist/: index.html, skrypt, style i locales/
```

## Uruchomienie bez serwera

Po `npm run build` w katalogu `dist/` powstaje kilka statycznych plików: `index.html`, skrypt i arkusz stylów w `assets/` oraz pliki językowe w `locales/`. Otwórz `index.html` dwuklikiem, serwer nie jest potrzebny. Cały katalog `dist/` trzeba trzymać razem (przenoś go albo wysyłaj w całości, nie sam `index.html`), bo strona wczytuje pozostałe pliki z sąsiednich ścieżek.

## Język i waluta

Ikona koła zębatego w nagłówku otwiera ustawienia: **język** (polski, English) i **walutę** (PLN, EUR, USD, GBP, SEK, NOK, DKK, CHF, CZK). Język jest wykrywany z przeglądarki, a ręczny wybór zapamiętuje się w `localStorage` pod kluczem `planner-plytek/lang`. Nie trafia do projektu ani do eksportu. Waluta jest zapisana w projekcie. Zmiana waluty nie przelicza cen, zmienia tylko ich oznaczenie. **Nowy projekt** zachowuje bieżącą walutę i bierze jej domyślne ceny.

## Tłumaczenia

Teksty interfejsu są w plikach `public/locales/<kod>.js` (`pl.js`, `en.js`). Po budowaniu trafiają do `dist/locales/` pod tymi samymi nazwami, bez hasha. Każdy plik to zwykły skrypt, który wpisuje się do `window.PLANNER_LOCALES`.

- **Poprawienie tekstu w gotowym `dist/`:** otwórz `dist/locales/pl.js` lub `en.js` w edytorze, zmień tekst po prawej stronie klucza i odśwież stronę. Przebudowa nie jest potrzebna. Nie zmieniaj kluczy, zmiennych `{{...}}` ani znaczników `<b>...</b>`.
- **Dodanie języka:** skopiuj `en.js` do `<kod>.js` (np. `de.js`), zmień kod w ostatniej linii nagłówka (`window.PLANNER_LOCALES.<kod>`), pole `name` i teksty, a potem dodaj `<script src="./locales/<kod>.js"></script>` obok pozostałych skryptów językowych: pracując w zbudowanym `dist/`, w `dist/index.html`; w projekcie źródłowym w `index.html` (i zbuduj ponownie). Liczbę mnogą zapisuje się końcówkami `_one`, `_few`, `_many`, `_other` (angielski potrzebuje `_one` i `_other`, polski `_one`, `_few`, `_many`). Brakujący klucz pokazuje się po angielsku.
- **Testy:** `npm test` sprawdza, czy każdy język ma te same klucze, zmienne i znaczniki co polski, oraz że w angielskim interfejsie nie ma polskich tekstów.

## Gdzie zapisują się dane

Projekt zapisuje się automatycznie w `localStorage` przeglądarki pod kluczem `planner-plytek/project`. Przyciski **Eksportuj** i **Importuj** zapisują projekt do pliku JSON i wczytują go z powrotem. **Nowy projekt** przywraca ustawienia domyślne.
