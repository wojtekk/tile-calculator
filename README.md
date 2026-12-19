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
npm run build   # jeden plik dist/index.html
```

## Uruchomienie bez serwera

Po `npm run build` w katalogu `dist/` powstaje jeden plik `index.html` z całym kodem i stylami. Otwórz go dwuklikiem, serwer nie jest potrzebny.

## Gdzie zapisują się dane

Projekt zapisuje się automatycznie w `localStorage` przeglądarki pod kluczem `planner-plytek/project`. Przyciski **Eksportuj** i **Importuj** zapisują projekt do pliku JSON i wczytują go z powrotem. **Nowy projekt** przywraca ustawienia domyślne.
