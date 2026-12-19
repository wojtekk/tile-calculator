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
- Dla każdej ściany: czy kładziemy płytki, wysokość płytek, otwory (drzwi/okno) z wymiarami, położeniem, wysokością osadzenia i głębokością ościeża.
- Układ: prosto, karo, jodełka — osobno dla ścian i dla podłogi.
- Wymiar płytki, szerokość fugi, zapas — osobno dla ścian i dla podłogi.
- Dwie metody liczenia: z ułożenia (wynik główny) i z powierzchni (porównanie).
- Wizualizacja 3D + rzuty ścian i podłogi; zdjęcie płytki jako tekstura, kolor fugi, kolor niepokrytej ściany.
- Działa lokalnie, bez internetu i kont; dane zapisują się w przeglądarce, eksport/import JSON.

**Nie-cele (świadomie poza zakresem)**
- Więcej niż jedna płytka na ścianach (pasy dekoracyjne, inna płytka na jednej ścianie). Jedna płytka ścienna + jedna podłogowa.
- Inne układy niż trzy wymienione (mijanka/cegiełka, jodełka francuska, chevron, wzory mieszane).
- Listwy, cokoły, profile — ilości i ceny.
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

**Jedno nazewnictwo:** ściany nazywane są literami `A`, `B`, `C`, … zgodnie z ruchem wskazówek zegara od lewego górnego narożnika kształtu w położeniu 0°. Pole wymiaru nosi literę ściany, której długość ustawia; długości pozostałych ścian program wylicza. Na schemacie wszystkie ściany mają litery: wpisywane — pogrubione kobaltem, wyliczane — szare. *(Decyzja użytkownika: te same litery wszędzie, zamiast osobnych liter wymiarów i numerów Ś1, Ś2, …)*

- **Prostokąt** (4 ściany `A`–`D`): wpisujemy `A` szerokość i `B` głębokość; `C = A`, `D = B`.
- **L** (6 ścian `A`–`F`, wycięcie w prawym dolnym narożniku w położeniu 0°): wpisujemy `A` szerokość, `F` głębokość, `C` szerokość wycięcia, `D` głębokość wycięcia (`C < A`, `D < F`); wyliczane `B = F − D`, `E = A − C`.
- **T** (8 ścian `A`–`H`, trzon w dół): wpisujemy `A` szerokość belki, `B` głębokość belki, `E` szerokość trzonu, `D` długość trzonu, `G` odsunięcie trzonu od lewej (domyślnie wyśrodkowany); wyliczane `H = B`, `F = D`, `C = A − G − E`.
- **Wysokość pomieszczenia** (bez litery, żeby nie myliła się ze ścianą `H` w T) — wspólna; potrzebna do 3D i jako górny limit wysokości płytek.
- **Płytki do wysokości (domyślnie)** — wspólna domyślna wysokość płytek dla ścian (cm, od podłogi, max wysokość pomieszczenia). Ściany idą za nią, dopóki użytkownik nie wpisze na ścianie innej wartości. Pod polem ta sama podpowiedź „Bez docinania w pionie” co przy ścianie (5.2). *(Decyzja użytkownika: domyślna wysokość + nadpisanie na ścianie.)*

- **Obrót:** mała ikonka ⟳ w rogu schematu obraca kształt o 90° zgodnie z ruchem wskazówek zegara (0°/90°/180°/270°), dla każdego kształtu, także prostokąta. Obrót zastępuje wybór narożnika wycięcia; ma pomóc użytkownikowi zobaczyć plan tak, jak wygląda jego mieszkanie. Litery ścian obracają się razem z kształtem. Lustrzane L to obrót z zamienionymi szerokością i głębokością, więc osobny przycisk odbicia nie jest potrzebny *(moja decyzja)*.

Przy nazwie ściany w formularzu podana jest jej długość („Ściana E · 320 cm”). **Obrót nie zmienia nazw:** ściana zachowuje swoją literę, ustawienia i otwory, zmienia się tylko jej miejsce na rysunku *(moja decyzja — inaczej obrót „przenosiłby” drzwi na inną ścianę)*. Zmiana kształtu (np. L → T) resetuje listę ścian.

Walidacja: wszystkie wymiary > 0, wycięcie/trzon mniejsze od obrysu; przy błędzie pole jest oznaczone, a wynik nie jest liczony.

**Domyślny projekt** (wartości użytkownika, ładowane przy pierwszym uruchomieniu): kształt L, `A` 178, `F` 283, `C` 30, `D` 127 (wyliczane `B` 156, `E` 148), wysokość pomieszczenia 269, domyślne płytki do wysokości 232 (wszystkie ściany idą za domyślną). Drzwi 71 × 206 na ścianie `E`, 0 cm od ściany `F`, ościeże 0. Okno 83 × 71, ościeże 18, na ścianie `A`, 58 cm od ściany `F`, górna krawędź na 232 (od podłogi 161).
*Otwarte:* użytkownik zmierzył też `B` 152 i `E` 151, ale te pomiary nie domykają obrysu (`C + E` = 181 ≠ `A` 178, `B + D` = 279 ≠ `F` 283). Przy 4 wpisywanych wymiarach program wylicza `B` 156 i `E` 148.

### 5.2 Ściana
- `kładziemy płytki` (tak/nie, domyślnie tak),
- `płytki do wysokości` (cm, od podłogi; domyślnie = „Płytki do wysokości (domyślnie)” z kroku 1, max wysokość pomieszczenia) — tak brzmi etykieta pola. Wpisanie innej wartości niż domyślna nadpisuje ją dla tej ściany: przy polu pojawia się przycisk „Przywróć domyślną (232 cm)”, a zmiana domyślnej nie rusza już tej ściany. Ściana idąca za domyślną ma przy polu dopisek „domyślna”. Wpisanie z powrotem wartości równej domyślnej znów wiąże ścianę z domyślną,
- **podpowiedź pod polem:** program liczy, ile zostaje na górny rząd przy wysokości rzędu `wysokość płytki + fuga`. Gdy górny rząd jest docinany, pokazuje np. „Górny rząd to pas 29 cm. Bez docinania w pionie: [180 cm] [241 cm]” — przyciski ustawiają najbliższą wysokość w dół i w górę z samych całych rzędów (wariant w górę tylko gdy nie przekracza wysokości pomieszczenia). Gdy zostaje mniej niż 1 cm — „Same całe rzędy (n)”. Podpowiedź uwzględnia orientację płytki na ścianach (dla jodełki i karo — pomijana) *(moja decyzja)*,
- lista otworów.

### 5.3 Otwór
- typ: drzwi / okno,
- szerokość, wysokość (cm),
- odległość od sąsiedniej ściany: pole `Od ściany [F▾]` z wyborem jednej z dwóch ścian sąsiadujących (domyślnie lewa, patrząc od środka pomieszczenia). Tak użytkownik mierzy w domu („okno 58 cm od ściany F”), więc nie musi przeliczać na „od lewej” *(decyzja z domyślnych wartości użytkownika)*. Program przelicza to na położenie od lewego końca ściany: od lewej sąsiadki `x = odstęp`, od prawej `x = długość − szerokość − odstęp`,
- wysokość osadzenia od podłogi (dla drzwi stale 0); dla okna pod polem podpowiedź „Górna krawędź okna: … cm”, bo użytkownik często zna wysokość góry okna, a nie parapetu,
- głębokość ościeża (cm, domyślnie 0); w formularzu pole ma krótką etykietę `Ościeże` (pełna nazwa w podpowiedzi po najechaniu), żeby mieściła się w jednej linii z pozostałymi polami,
- `płytki na ościeżu` (tak/nie) — tak brzmi etykieta opcji; domyślnie **tak dla okna, nie dla drzwi** (ościeże drzwi zwykle zakrywa ościeżnica) *(moja decyzja)*. Gdy głębokość = 0, opcja jest nieaktywna.

Blok otworu ma w nagłówku typ („Drzwi”, „Okno”) i ikonę kosza do usunięcia (z opisem „Usuń otwór” dla czytników ekranu). Pod listą otworów są przyciski `Dodaj drzwi` i `Dodaj okno`, każdy z kolorową ikoną: drzwi z klamką, okno ze szprosami i parapetem.

Walidacja: otwór musi mieścić się w ścianie (w poziomie i do wysokości pomieszczenia), otwory na jednej ścianie nie mogą na siebie nachodzić. Błąd → ostrzeżenie przy otworze i na karcie wyniku; wynik ścian nie jest liczony, dopóki błąd nie zostanie poprawiony.

## 6. Płytki i układ

Osobne ustawienia dla **ścian** i dla **podłogi**:
- wymiar płytki `a × b` (cm, domyślnie 59,8 × 59,8 — decyzja użytkownika). Pole przyjmuje wymiar rzeczywisty (roboczy) z karty producenta, nie nominalny: płytka „60×60” rektyfikowana ma zwykle 59,7–59,8 cm, nierektyfikowana może odbiegać bardziej. Podpowiedź pod polem: „Podaj wymiar z opakowania lub karty technicznej”. Z fugą 2 mm moduł wynosi dokładnie 60 cm,
- fuga `g` (mm, domyślnie 2 mm na ścianach, 3 mm na podłodze — *moja decyzja, typowe wartości*),
- układ: `prosto` / `karo` / `jodełka`,
- punkt startowy: `od środka` (domyślnie) / `od lewego dolnego narożnika`,
- obrót układu 0°/90° (dla płytek prostokątnych w układzie prostym i dla kierunku jodełki),
- zapas dla metody z powierzchni (domyślnie wg układu, edytowalny),
- **cena za m²** (zł/m², domyślnie 120 — *moja decyzja, wartość przykładowa*; 0 lub puste = bez kosztu). Pod ceną podpowiedź „Koszt liczymy od pełnych paczek, bo tak kupisz płytki w sklepie. Wyliczenie cen jest w widoku Kosztorys”. Ściany i podłoga mają osobne ceny (przełącznik Ściany / Podłoga w kroku 3),
- zapas na stłuczki dla metody z ułożenia (domyślnie 5 %, edytowalny),
- sztuk w paczce (opcjonalnie) — wtedy wynik podaje też liczbę paczek; program pokazuje przy tym m² w paczce,
- klej i fuga (opcja „Licz klej i fugę”, osobno dla ścian i podłogi): grubość płytki, zużycie kleju, wielkość i cena worka kleju oraz opakowania fugi — szczegóły w 7.6,
- wygląd, osobno dla ścian i podłogi, w kroku 3 pod tym samym przełącznikiem Ściany / Podłoga co ceny *(decyzja użytkownika; dawny osobny krok „Wygląd” znika)*: zdjęcie płytki (opcjonalne); dla ścian kolor płytki (gdy brak zdjęcia; domyślnie `#DDDDDD` — średni kolor zdjęcia płytki ściennej użytkownika), kolor fugi i kolor ściany bez płytek (domyślnie biały `#FFFFFF`); dla podłogi kolor płytki (domyślnie `#BAB5B4` — średni kolor zdjęcia płytki podłogowej użytkownika) i własny kolor fugi. Domyślnie obie fugi `#CDD2D1` *(moja decyzja)*. Gdy użytkownik wskaże zdjęcie, program może zaproponować kolor płytki jako średni kolor środka zdjęcia *(moja propozycja)*.

Kolor niepokrytej ściany — jedno ustawienie globalne.

**Punkt startowy** *(moja decyzja)*:
- Każda powierzchnia (ściana, podłoga) układana jest niezależnie — fugi nie są ciągłe przez narożniki.
- **Ściany, „od środka”:** w poziomie symetrycznie względem środka ściany — program sprawdza dwa warianty (oś ściany w środku płytki albo w fudze) i wybiera ten, który daje szersze skrajne docinki; w pionie pierwszy rząd całych płytek od podłogi, docinka u góry pod wysokością płytek.
- **Podłoga, „od środka”:** symetrycznie w obu kierunkach względem środka prostokąta otaczającego obrys (dla L i T też), z tym samym wyborem wariantu „środek płytki / fuga” w każdym kierunku.
- **„Od lewego dolnego narożnika”:** pierwsza płytka w narożniku (dla podłogi — narożnik prostokąta otaczającego).
- Dla karo i jodełki „środek” oznacza, że środek wzoru (wierzchołek rombu / punkt styku pary jodełki) leży w punkcie środkowym; bez wyboru wariantu.

**Układy:**
- **Prosto** — siatka płytek równoległa do krawędzi.
- **Karo** — ta sama siatka obrócona o 45°.
- **Jodełka** — klasyczna jodełka z prostokątnych płytek (pary płytek pod kątem 90°, oś wzoru pionowa na ścianach, wzdłuż dłuższego boku na podłodze; obrót 90° zmienia oś). Wymaga płytki prostokątnej; dla płytki kwadratowej opcja jest wyłączona z podpowiedzią.

## 7. Obliczenia

### 7.1 Powierzchnie do pokrycia
- **Ściana:** prostokąt `długość × wysokość płytek` minus części otworów leżące poniżej wysokości płytek.
- **Ościeża** (gdy `płytki na ościeżu`): pasy o szerokości = głębokość ościeża, w części poniżej wysokości płytek:
  - okno: dwa boczne pasy (wysokość × głębokość), parapet/dół (szerokość × głębokość), jeśli dół okna < wysokość płytek, góra (szerokość × głębokość), jeśli góra okna ≤ wysokość płytek;
  - drzwi: dwa boczne pasy + góra (jeśli w zasięgu płytek), bez dołu.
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
- m² do zakupu = pełne paczki × sztuk w paczce × powierzchnia płytki (gdy nie podano sztuk w paczce: wynik główny × powierzchnia płytki),
- sztuki z metody z powierzchni,
- różnica między metodami (szt. i %),
- paczki (gdy podano sztuk w paczce), z polską odmianą liczebnika (1 paczka, 22 paczki, 7 paczek, 12 paczek),
- klej: liczba worków i kg, fuga: liczba opakowań i kg — gdy włączona opcja z 7.6,
- ostrzeżenia (błędy walidacji, wąskie paski).

Karty nie pokazują cen ani paska z sumą pod spodem: koszty są w widoku Kosztorys (7.7) *(decyzja użytkownika)*. Bez dopisku o partii produkcyjnej *(decyzja użytkownika)*.

### 7.5 Lista powierzchni
Osobny widok „Lista” (obok 3D, Ściana, Podłoga) — tabela do sprawdzenia, skąd biorą się metry:
- kolumny: **Powierzchnia**, **Wymiar** (cm), **m²**;
- wiersz na każdą ścianę: `długość × wysokość płytek` i powierzchnia brutto; pod nią wcięte wiersze: `− drzwi/okno` (wymiar części otworu poniżej wysokości płytek, powierzchnia ujemna), `+ ościeże` (rozpisane pasy, np. `2 × 100 × 20 + 90 × 20`) i `netto`, gdy różni się od brutto;
- ściany bez płytek — szary wiersz „bez płytek”;
- **Ściany razem**, **Podłoga** (powierzchnia obrysu, bez progów), **Razem** (ściany + podłoga).
Wartości pochodzą z tych samych obliczeń co 7.1, więc suma ścian = m² netto na karcie Ściany.


### 7.6 Klej i fuga
Opcja `Licz klej i fugę` w kroku 3 (domyślnie włączona; po wyłączeniu pola i wiersze na kartach znikają) *(decyzja użytkownika: opcja; domyślne włączenie — moja decyzja)*. Liczymy z **powierzchni netto** z 7.1 (tej samej co w widoku Lista, z ościeżami), osobno dla ścian i podłogi, z zapasem 10 % *(moja decyzja)*:
- **klej** [kg] = m² netto × zużycie [kg/m²] × 1,1; worki = zaokrąglenie w górę (kg / worek);
- **fuga** [kg] = m² netto × (A + B) / (A × B) × C × D × 1,6 × 1,1, gdzie A, B to boki płytki, C grubość płytki, D szerokość spoiny (wszystko w mm), a 1,6 kg/dm³ to gęstość fugi cementowej (wzór podawany przez producentów fug); opakowania = zaokrąglenie w górę.

Pola (osobno dla ścian i podłogi): grubość płytki (mm, domyślnie 7 — *decyzja użytkownika*), zużycie kleju (kg/m², domyślnie 5 na ścianach i 6,5 na podłodze), worek kleju (kg, domyślnie 25), opakowanie fugi (kg, domyślnie 2), cena worka kleju (zł, domyślnie 70) i cena opakowania fugi (zł, domyślnie 35) — ceny przykładowe, *moja decyzja*. Pod polami podpowiedź zależna od dłuższego boku płytki: do 20 cm paca 6 mm i 2,5–3 kg/m², do 40 cm 8 mm i 3,5–4, do 60 cm 10–12 mm i 5–6, powyżej 12 mm i 7–8; duży format na podłodze metodą kombinowaną (klej na podłoże i na płytkę) zwiększa zużycie o około 1,5 kg/m². Wartości orientacyjne: użytkownik wpisuje zużycie z worka konkretnego kleju *(moja decyzja)*.

### 7.7 Kosztorys
Osobny widok „Kosztorys” (obok 3D, Ściana, Podłoga, Lista) — tu są wszystkie wyliczenia cen; karty wyników pokazują tylko ilości *(decyzja użytkownika)*. Tabela z kolumnami Pozycja, Ilość, Cena, Wartość, osobno dla ścian i podłogi:
- **płytki**: paczki i m² do zakupu (z 7.4) × cena za m² — koszt liczony od pełnych paczek,
- **klej**: worki × cena worka, **fuga**: opakowania × cena opakowania (wiersze tylko przy włączonej opcji z 7.6),
- wiersz „Ściany razem” / „Podłoga razem” i na końcu „Razem” dla całego pomieszczenia.

Ceny wpisuje się w kroku 3, osobno dla ścian i podłogi. Cena 0 lub puste pole = pozycja bez ceny (w tabeli „—”, nie wchodzi do sumy). Kwoty w złotych, bez groszy. Tabela odświeża się przy każdej zmianie danych.

## 8. Wizualizacja (cel dodatkowy)

### 8.1 Rzuty (SVG)
- Rzut każdej ściany od środka pomieszczenia: płytki z fugą, otwory, wysokość płytek, niepokryta część ściany w kolorze ściany, wymiary. Docinki zaznaczone innym odcieniem/kreskowaniem, wąskie paski — czerwonym obrysem.
- Rzut podłogi z góry z układem płytek i literami ścian.
- Rzuty używają dokładnie tych samych wielokątów co metoda z ułożenia — rysunek i liczba sztuk zawsze się zgadzają.

### 8.2 Widok 3D (Three.js)
- Pomieszczenie bez sufitu; obrót przeciąganiem myszą wokół pionowej osi (kąt patrzenia z góry stały, ok. 35°), przybliżanie kółkiem.
- **Ściany z przodu jako przezroczyste kontury** (decyzja użytkownika): ściana jest „z przodu”, gdy jest zwrócona do kamery **albo** jej środek leży bliżej kamery niż środek pomieszczenia. Drugi warunek łapie ściany wcięcia w L/T, które patrzą wnętrzem w stronę kamery, ale zasłaniają resztę pokoju. Takie ściany rysowane są tylko przerywanym konturem na pełną wysokość (z linią wysokości płytek i obrysem otworów), bez wypełnienia — wnętrze zostaje widoczne. Pozostałe ściany są pełne, z płytkami.
- Wybrana ściana (z planu w kroku 2) ma kobaltowy obrys — pełny albo przerywany, gdy jest z przodu.
- Ściany z otworami, płytki do zadanej wysokości, powyżej kolor ściany; podłoga z płytkami.
- **Ościeża widoczne w 3D:** otwór ma głębokość ościeża — przez otwór widać boczne ościeża, nadproże i (w oknie) parapet, a w głębi szybę lub skrzydło drzwi. Ościeże z `płytki na ościeżu` pokazuje siatkę płytek ze spoinami: rzędy i kolumny są przedłużeniem siatki ściany, więc spoiny na ościeżu trafiają w spoiny na ścianie, a w głąb ościeża każda płytka jest jednym dociętym paskiem o szerokości głębokości ościeża. Boki są w płytkach tylko do `płytki do wysokości`, a nadproże tylko gdy górna krawędź otworu jest na tej wysokości lub niżej. Bez tej opcji, a także na ścianie bez płytek, ościeże ma kolor ściany. Na ścianach rysowanych jako kontury ościeże pokazane jest tylko obrysem otworu.
- Płytki rysowane z tych samych wielokątów co rzuty (instancjonowanie lub scalona geometria — decyzja buildera, ze względu na wydajność przy tysiącach płytek).

### 8.3 Zdjęcie płytki
- „Wgraj zdjęcie płytki” osobno dla ścian i podłogi → kadrowanie: użytkownik zaznacza prostokąt jednej płytki na zdjęciu → obraz zmniejszany do max 1024 px na dłuższym boku i zapisywany jako data URL.
- Tekstura nakładana na każdą płytkę, obraca się z płytką (karo, jodełka); losowy obrót 0°/180° kolejnych płytek, żeby ograniczyć widoczne powtórzenia.
- Bez zdjęcia — kolor płytki. Fuga zawsze w wybranym kolorze.

## 9. Zapis danych
- Automatyczny zapis całego projektu w `localStorage` przy każdej zmianie.
- Eksport/import pliku JSON (z wersją schematu); zdjęcia w środku jako data URL. Przyciski „Importuj” i „Eksportuj” stoją obok nazwy „Planner płytek” w nagłówku lewego panelu, przypiętym do góry: zostaje widoczny przy przewijaniu formularza.
- „Nowy projekt” z potwierdzeniem.
- Przy przekroczeniu limitu `localStorage` — komunikat i podpowiedź, żeby wyeksportować JSON albo zmniejszyć zdjęcie.

## 10. Układ ekranu (szkic)

```
┌──────────────────────────────┬──────────────────────────────────┐
│ 1. Pomieszczenie             │ 3D·Ściana·Podłoga·Lista·Kosztorys│
│    kształt: (•)□ ( )L ( )T   │                                  │
│    schemat ścian A, B, C…    │        widok 3D / rzut ściany    │
│    wysokość 250 cm           │                                  │
│ 2. Ściany: mały plan, klik   │                                  │
│    → E · płytki do 210 cm    ├──────────────────────────────────┤
│    otwory: + drzwi + okno    │  ŚCIANY            PODŁOGA       │
│ 3. Płytki: ściany | podłoga  │  18,4 m² netto     6,2 m² netto  │
│  59,8×59,8, fuga 2 mm, prosto│  128 szt. (+5%)    42 szt. (+5%) │
│    zapas 10 %, ceny, klej    │  pow.: 121 szt.    pow.: 40 szt. │
│    wygląd: kolory, zdjęcie   │  11 paczek         4 paczki      │
└──────────────────────────────┴──────────────────────────────────┘
```
W kroku 2 zamiast listy przycisków jest mały plan pomieszczenia (w aktualnym obrocie): klik w krawędź wybiera ścianę, wybrana jest pogrubiona kobaltem, ściany bez płytek — przerywane szare. Nad formularzem ściany: nazwa i długość wybranej.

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
- okno z ościeżem 15 cm, częściowo powyżej wysokości płytek → poprawne pasy ościeży;
- prostokąt, L i T → poprawne pole podłogi i lista ścian;
- karo i jodełka na prostokącie → suma pól kawałków = pole powierzchni (± tolerancja), liczba sztuk ≥ z metody z powierzchni bez zapasu;
- metoda z powierzchni → zgodna ze wzorem;
- walidacja: otwór poza ścianą, nachodzące otwory.
- klej i fuga: ściany 19,89 m² netto, klej 5 kg/m² → 109,4 kg (z 10 % zapasu), 5 worków po 25 kg = 350 zł przy 70 zł/worek; fuga dla płytki 59,8 × 59,8 × 0,7 cm, spoina 2 mm → 0,075 kg/m², 1,6 kg z zapasem, 1 opakowanie 2 kg;
- zgodność z zewnętrznym kalkulatorem: 24,78 m², płytka 60 × 60 × 0,8 cm, spoina 2 mm → fuga 2,1 kg (ten sam wzór, bez zapasu); klej 3,5 kg/m² → 87 kg (bez zapasu); 4 szt. w paczce 1,43 m², 73 szt. → 19 paczek;

## 13. Zostawione builderowi
- Dokładna konstrukcja geometrii jodełki i karo (byle była zgodna z opisem i testami).
- Wybór biblioteki do wielokątów i sposobu renderowania płytek w 3D.
- Styl wizualny interfejsu (czytelny, bez udziwnień).
- Szczegóły kadrowania zdjęcia.
