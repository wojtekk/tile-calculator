# Kalkulator płytek z wizualizacją — projekt

Data: 2026-12-19
Status: do akceptacji

## 1. Cel i powód

Lokalne narzędzie w przeglądarce do policzenia, ile płytek kupić na remont jednego pomieszczenia (typowo łazienka/kuchnia), **osobno na ściany i osobno na podłogę**. Użytkownik chce wiedzieć przed pójściem do sklepu: ile m² i ile sztuk (oraz paczek) zamówić.

- **Cel główny:** poprawna liczba płytek — m² i sztuki — dla ścian i podłogi.
- **Cel dodatkowy:** wizualizacja 3D pomieszczenia oraz rzut (widok z przodu) każdej ściany i rzut podłogi, z narysowanym układem płytek; opcjonalnie z teksturą ze zdjęcia płytki.

## 2. Cele, nie-cele, anty-cele

**Cele**
- Kształt pomieszczenia: prostokąt, L, T.
- Dla każdej ściany: czy kładziemy płytki, wysokość okładziny, otwory (drzwi/okno) z wymiarami, położeniem, wysokością osadzenia i głębokością ościeża.
- Układ: prosto, karo, jodełka — osobno dla ścian i dla podłogi.
- Wymiar płytki, szerokość fugi, zapas — osobno dla ścian i dla podłogi.
- Dwie metody liczenia: z ułożenia (wynik główny) i z powierzchni (porównanie).
- Wizualizacja 3D + rzuty ścian i podłogi; zdjęcie płytki jako tekstura, kolor fugi, kolor niepokrytej ściany.
- Działa lokalnie, bez internetu i kont; dane zapisują się w przeglądarce, eksport/import JSON.

**Nie-cele (świadomie poza zakresem)**
- Więcej niż jedna płytka na ścianach (pasy dekoracyjne, inna płytka na jednej ścianie). Jedna płytka ścienna + jedna podłogowa.
- Inne układy niż trzy wymienione (mijanka/cegiełka, jodełka francuska, chevron, wzory mieszane).
- Kleje, fugi, listwy, cokoły, profile — ilości i ceny.
- Skosy, nierówne/nieprostopadłe ściany, łuki.
- Przeszkody na podłodze (wanna, brodzik, zabudowa) i ściany zakryte meblami.
- Płytki na suficie.
- Optymalizacja wykorzystania ścinków.
- Wersja mobilna (zakładamy ekran komputera).

**Anty-cele (porażka, nawet jeśli „działa”)**
- Zaniżona liczba płytek — lepiej trochę za dużo niż zabraknąć (inna partia = inny odcień).
- Wynik liczony po cichu z błędnych danych (otwór poza ścianą, nachodzące otwory) — ma być widoczne ostrzeżenie.
- Konieczność serwera, konta lub połączenia z internetem.

## 3. Ograniczenia

- Lokalnie, w przeglądarce na komputerze; interfejs po polsku.
- Jednostki: wymiary pomieszczenia, otworów i płytek w **cm** (z dokładnością do 0,1 cm), fuga w **mm**; wyniki w m² z dwoma miejscami po przecinku.
- Dane (w tym zdjęcia płytek) w `localStorage` — zdjęcia trzeba zmniejszać, żeby zmieścić się w limicie (~5 MB).

## 4. Rozważone podejścia

| Podejście | Zalety | Wady |
|---|---|---|
| Jeden plik HTML, bez instalacji | Otwiera się dwuklikiem | Brak testów; logika docinek (karo, jodełka, otwory) trudna do sprawdzenia; trudny rozwój |
| **Vite + TypeScript + React + Three.js** (wybrane) | Silnik obliczeń jako czysty moduł z testami; React dobrze obsługuje dynamiczne listy (ściany, otwory); budowa do statycznego `dist/` | Wymaga Node.js do zbudowania |
| Aplikacja desktopowa (Tauri/Electron) | Natywne okno | Dużo konfiguracji, żadnej korzyści dla lokalnego kalkulatora |

**Wybór:** Vite + TypeScript + React + Three.js. Powód: najważniejsza jest poprawna liczba płytek, a tę zapewniają testy silnika obliczeń. Zaakceptowane przez użytkownika.

## 5. Model pomieszczenia

### 5.1 Kształt i wymiary
Użytkownik wybiera kształt i wpisuje jego wymiary przy schematycznym rysunku z oznaczonymi literami wymiarami. Program sam wyznacza obrys podłogi i listę ścian — dzięki temu ściany i podłoga zawsze do siebie pasują (obrys zawsze się „zamyka”). *(Moja decyzja — wpisywanie każdej ściany osobno pozwalałoby na obrys, który się nie domyka.)*

- **Prostokąt:** szerokość `A`, głębokość `B` → 4 ściany.
- **L:** obrys zewnętrzny `A × B`, wycięcie w jednym narożniku `C × D` (`C < A`, `D < B`) → 6 ścian. Wycięcie domyślnie w prawym górnym narożniku; lustrzane odbicie nie zmienia liczby płytek, ale użytkownik może wybrać narożnik, żeby rzut pasował do mieszkania.
- **T:** belka `A × B` (szerokość × głębokość), trzon `C × D` (szerokość × długość) wychodzący od belki, przesunięcie trzonu `E` od lewej krawędzi belki (domyślnie wyśrodkowany) → 8 ścian.
- **Wysokość pomieszczenia** `H` — wspólna; potrzebna do 3D i jako górny limit wysokości okładziny.

Ściany są numerowane zgodnie z ruchem wskazówek zegara od lewego górnego narożnika (Ś1, Ś2, …), z długością podaną przy nazwie. Na schemacie kształtu widać numery ścian.

Walidacja: wszystkie wymiary > 0, wycięcie/trzon mniejsze od obrysu; przy błędzie pole jest oznaczone, a wynik nie jest liczony.

### 5.2 Ściana
- `kładziemy płytki` (tak/nie, domyślnie tak),
- `wysokość okładziny` (cm, od podłogi; domyślnie = `H`, max `H`),
- lista otworów.

### 5.3 Otwór
- typ: drzwi / okno,
- szerokość, wysokość (cm),
- odległość od lewej krawędzi ściany (patrząc na ścianę od środka pomieszczenia),
- wysokość osadzenia od podłogi (dla drzwi stale 0),
- głębokość ościeża (cm, domyślnie 0),
- `ościeże w płytkach` (tak/nie, domyślnie tak, gdy głębokość > 0).

Walidacja: otwór musi mieścić się w ścianie (w poziomie i do `H`), otwory na jednej ścianie nie mogą na siebie nachodzić. Błąd → ostrzeżenie przy otworze i na karcie wyniku; wynik ścian nie jest liczony, dopóki błąd nie zostanie poprawiony.

## 6. Płytki i układ

Osobne ustawienia dla **ścian** i dla **podłogi**:
- wymiar płytki `a × b` (cm),
- fuga `g` (mm, domyślnie 2 mm na ścianach, 3 mm na podłodze — *moja decyzja, typowe wartości*),
- układ: `prosto` / `karo` / `jodełka`,
- punkt startowy: `od środka` (domyślnie) / `od lewego dolnego narożnika`,
- obrót układu 0°/90° (dla płytek prostokątnych w układzie prostym i dla kierunku jodełki),
- zapas dla metody z powierzchni (domyślnie wg układu, edytowalny),
- zapas na stłuczki dla metody z ułożenia (domyślnie 5 %, edytowalny),
- sztuk w paczce (opcjonalnie) — wtedy wynik podaje też liczbę paczek; program pokazuje przy tym m² w paczce,
- zdjęcie płytki (opcjonalne), kolor płytki (gdy brak zdjęcia), kolor fugi.

Kolor niepokrytej ściany — jedno ustawienie globalne.

**Punkt startowy** *(moja decyzja)*:
- Każda powierzchnia (ściana, podłoga) układana jest niezależnie — fugi nie są ciągłe przez narożniki.
- **Ściany, „od środka”:** w poziomie symetrycznie względem środka ściany — program sprawdza dwa warianty (oś ściany w środku płytki albo w fudze) i wybiera ten, który daje szersze skrajne docinki; w pionie pierwszy rząd całych płytek od podłogi, docinka u góry pod wysokością okładziny.
- **Podłoga, „od środka”:** symetrycznie w obu kierunkach względem środka prostokąta otaczającego obrys (dla L i T też), z tym samym wyborem wariantu „środek płytki / fuga” w każdym kierunku.
- **„Od lewego dolnego narożnika”:** pierwsza płytka w narożniku (dla podłogi — narożnik prostokąta otaczającego).
- Dla karo i jodełki „środek” oznacza, że środek wzoru (wierzchołek rombu / punkt styku pary jodełki) leży w punkcie środkowym; bez wyboru wariantu.

**Układy:**
- **Prosto** — siatka płytek równoległa do krawędzi.
- **Karo** — ta sama siatka obrócona o 45°.
- **Jodełka** — klasyczna jodełka z prostokątnych płytek (pary płytek pod kątem 90°, oś wzoru pionowa na ścianach, wzdłuż dłuższego boku na podłodze; obrót 90° zmienia oś). Wymaga płytki prostokątnej; dla płytki kwadratowej opcja jest wyłączona z podpowiedzią.

## 7. Obliczenia

### 7.1 Powierzchnie do pokrycia
- **Ściana:** prostokąt `długość × wysokość okładziny` minus części otworów leżące poniżej wysokości okładziny.
- **Ościeża** (gdy `ościeże w płytkach`): pasy o szerokości = głębokość ościeża, w części poniżej wysokości okładziny:
  - okno: dwa boczne pasy (wysokość × głębokość), parapet/dół (szerokość × głębokość), jeśli dół okna < wysokość okładziny, góra (szerokość × głębokość), jeśli góra okna ≤ wysokość okładziny;
  - drzwi: dwa boczne pasy + góra (jeśli w zasięgu okładziny), bez dołu.
- **Podłoga:** obrys kształtu (bez przeszkód). Progi w otworach drzwiowych (grubość muru pod drzwiami) nie są doliczane *(moja decyzja — zwykle jest tam listwa progowa)*.

Powierzchnia netto = suma powyższego; ościeża są doliczane do ścian.

### 7.2 Metoda z ułożenia (wynik główny)
1. Dla każdej powierzchni (ściana z otworami, podłoga) generowane są wielokąty płytek wg układu, fugi i punktu startowego, pokrywające prostokąt otaczający.
2. Każda płytka jest przycinana do powierzchni (wielokąt z otworami) — operacja przecięcia wielokątów.
3. Każdy niepusty kawałek (pole > 1 cm²) liczy się jako **jedna cała płytka** (bez ponownego wykorzystania ścinków — świadomie pesymistycznie). Kawałki ≤ 1 cm² są pomijane, żeby błędy zaokrągleń nie dodawały fikcyjnych płytek.
4. **Ościeża** *(moja decyzja — uproszczenie, ościeża nie są rysowane w układzie wzoru; płytki na ościeżach zawsze prosto)*. Oznaczenia: `L` dłuższy, `S` krótszy bok płytki, `d` głębokość ościeża, `g` fuga.
   - Wariant A (dłuższy bok wzdłuż pasa, możliwy gdy `d ≤ S`): z płytki `kA = floor((S + g) / (d + g))` pasków o długości `L`.
   - Wariant B (krótszy bok wzdłuż pasa, możliwy gdy `d ≤ L`): z płytki `kB = floor((L + g) / (d + g))` pasków o długości `S`.
   - Dla danego wariantu: liczba pasków na ścianę = suma po wszystkich pasach ościeży `ceil(długość pasa / (długość paska + g))`; płytki na ościeża ściany = `ceil(liczba pasków / k)` — zaokrąglenie raz na ścianę (paski z jednej płytki mogą iść na różne pasy tej samej ściany).
   - Wybierany jest wariant dający mniej płytek; gdy możliwy tylko jeden — ten.
   - Gdy `d > L` (ościeże głębsze niż płytka): każdy pas liczony jest jak mała powierzchnia metodą z ułożenia (prosto, od narożnika).
5. Suma sztuk dla ścian (wszystkie ściany z `kładziemy płytki`) i osobno dla podłogi.
6. Wynik = `ceil(suma × (1 + zapas na stłuczki))`.

**Ostrzeżenie o wąskich paskach** (tylko układ prosty): jeśli przy krawędzi powierzchni lub otworu powstaje pasek węższy niż 1/3 odpowiedniego boku płytki, rzut zaznacza go, a karta wyniku pokazuje podpowiedź (np. zmiana punktu startowego).

### 7.3 Metoda z powierzchni (porównanie)
`sztuki = ceil(m² netto × (1 + zapas układu) / ((a + g) × (b + g)))`

Domyślne zapasy (na podstawie poradników producentów i sklepów, edytowalne):

| Układ | Zapas domyślny | Źródła (zakres) |
|---|---|---|
| Prosto | 10 % | 5–10 % (eplytki.pl, MFstore, Opoczno: 10 % do 10 m²; TCNA via makecalcs.net: 10 %) |
| Karo | 15 % | 15–20 % (Opoczno: 15 % do 10 m²; calcsummit, tilecalculators.com: 15 %) |
| Jodełka | 20 % | 15–25 % (iglazura24: 20 % dla małych pomieszczeń; UseCalcPro: 20 %; NTCA: 20–25 %) |

W aplikacji przy polu zapasu jest podpowiedź z zakresem i dopiskiem, że w małych pomieszczeniach warto brać górną granicę.

### 7.4 Karta wyniku
Dwie karty, **Ściany** i **Podłoga**:
- m² netto,
- sztuki z ułożenia (w tym: całe / docinane), + zapas na stłuczki → **wynik główny** (wyróżniony),
- m² do zakupu = wynik główny × powierzchnia płytki,
- sztuki z metody z powierzchni,
- różnica między metodami (szt. i %),
- paczki (gdy podano sztuk w paczce),
- ostrzeżenia (błędy walidacji, wąskie paski).

Dopisek: kupuj całość z jednej partii produkcyjnej.

## 8. Wizualizacja (cel dodatkowy)

### 8.1 Rzuty (SVG)
- Rzut każdej ściany od środka pomieszczenia: płytki z fugą, otwory, wysokość okładziny, niepokryta część ściany w kolorze ściany, wymiary. Docinki zaznaczone innym odcieniem/kreskowaniem, wąskie paski — czerwonym obrysem.
- Rzut podłogi z góry z układem płytek i numerami ścian.
- Rzuty używają dokładnie tych samych wielokątów co metoda z ułożenia — rysunek i liczba sztuk zawsze się zgadzają.

### 8.2 Widok 3D (Three.js)
- Pomieszczenie z obrotem i przybliżaniem kamery myszą; bez sufitu; ściany zwrócone do kamery są ukrywane, żeby było widać wnętrze.
- Ściany z otworami i ościeżami, płytki do wysokości okładziny, powyżej kolor ściany; podłoga z płytkami.
- Płytki rysowane z tych samych wielokątów co rzuty (instancjonowanie lub scalona geometria — decyzja buildera, ze względu na wydajność przy tysiącach płytek).

### 8.3 Zdjęcie płytki
- „Wgraj zdjęcie płytki” osobno dla ścian i podłogi → kadrowanie: użytkownik zaznacza prostokąt jednej płytki na zdjęciu → obraz zmniejszany do max 1024 px na dłuższym boku i zapisywany jako data URL.
- Tekstura nakładana na każdą płytkę, obraca się z płytką (karo, jodełka); losowy obrót 0°/180° kolejnych płytek, żeby ograniczyć widoczne powtórzenia.
- Bez zdjęcia — kolor płytki. Fuga zawsze w wybranym kolorze.

## 9. Zapis danych
- Automatyczny zapis całego projektu w `localStorage` przy każdej zmianie.
- Eksport/import pliku JSON (z wersją schematu); zdjęcia w środku jako data URL.
- „Nowy projekt” z potwierdzeniem.
- Przy przekroczeniu limitu `localStorage` — komunikat i podpowiedź, żeby wyeksportować JSON albo zmniejszyć zdjęcie.

## 10. Układ ekranu (szkic)

```
┌──────────────────────────────┬──────────────────────────────────┐
│ 1. Pomieszczenie             │  [ 3D ] [ Rzuty ]                │
│    kształt: (•)□ ( )L ( )T   │                                  │
│    schemat z wymiarami A..E  │        widok 3D / rzut ściany    │
│    H = 250 cm                │                                  │
│ 2. Ściany  Ś1 Ś2 Ś3 Ś4 ...   │                                  │
│    [x] płytki  wys. 200 cm   ├──────────────────────────────────┤
│    otwory: + drzwi + okno    │  ŚCIANY            PODŁOGA       │
│ 3. Płytki: ściany | podłoga  │  18,4 m² netto     6,2 m² netto  │
│    30×60, fuga 2 mm, prosto  │  128 szt. (+5%)    42 szt. (+5%) │
│    zapas 10 %, zdjęcie...    │  pow.: 121 szt.    pow.: 40 szt. │
│ 4. Wygląd: kolor ściany      │  11 paczek         4 paczki      │
└──────────────────────────────┴──────────────────────────────────┘
```
Lewa kolumna: formularz; prawa: wizualizacja na górze, karty wyników na dole (widoczne cały czas). Wartości na szkicu są przykładowe.

## 11. Technologia (moje decyzje)
- Vite + TypeScript + React; Three.js do 3D (bezpośrednio lub przez `@react-three/fiber` — decyzja buildera); SVG do rzutów.
- Przecinanie wielokątów: sprawdzona biblioteka (np. `clipper2-js` lub `polygon-clipping`) — decyzja buildera.
- Testy: Vitest dla silnika obliczeń.
- Uruchomienie: `npm install`, `npm run dev`; `npm run build` daje statyczny `dist/` do otwierania lokalnie (z względnymi ścieżkami).
- Struktura: silnik obliczeń (geometria, układy, liczenie) jako moduł bez zależności od React/Three; UI i wizualizacja go wywołują.

## 12. Weryfikacja
Testy silnika na przypadkach, które da się policzyć ręcznie, m.in.:
- ściana 300 × 240, płytka 30 × 60, fuga 0, prosto od narożnika → dokładnie 40 całych płytek, 0 docinek;
- ta sama ściana z fugą 2 mm → zgodna z ręcznym wyliczeniem liczba całych i docinanych;
- drzwi 80 × 200 na ścianie → właściwe odjęcie powierzchni i liczba płytek;
- okno z ościeżem 15 cm, częściowo powyżej wysokości okładziny → poprawne pasy ościeży;
- prostokąt, L i T → poprawne pole podłogi i lista ścian;
- karo i jodełka na prostokącie → suma pól kawałków = pole powierzchni (± tolerancja), liczba sztuk ≥ z metody z powierzchni bez zapasu;
- metoda z powierzchni → zgodna ze wzorem;
- walidacja: otwór poza ścianą, nachodzące otwory.

## 13. Zostawione builderowi
- Dokładna konstrukcja geometrii jodełki i karo (byle była zgodna z opisem i testami).
- Wybór biblioteki do wielokątów i sposobu renderowania płytek w 3D.
- Styl wizualny interfejsu (czytelny, bez udziwnień).
- Szczegóły kadrowania zdjęcia.
