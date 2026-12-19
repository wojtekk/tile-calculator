# Strefy na ścianie (z płytkami lub bez) — krótki projekt

Rozszerzenie: [kalkulator płytek](2026-12-19-kalkulator-plytek-design.md).

## Po co

Czasem płytki mają leżeć tylko na fragmencie ściany (prysznic: pas do sufitu przy ścianie
wyłożonej do 120 cm), albo jakiś fragment ma zostać bez płytek (lustro, wnęka na szafkę).
Dziś płytki leżą tylko od podłogi do `tileHeight` na całej długości ściany, więc takiej
ściany nie da się policzyć dokładnie.

## Cele / nie-cele

- Cel: nowy rodzaj prostokąta na ścianie, **strefa**, definiowana jak drzwi i okno
  (szerokość, wysokość, od ściany, od podłogi, głębokość), z przełącznikiem „z płytkami / bez”.
- Cel: poprawna liczba m² i płytek, rzut ściany i widok 3D.
- Nie-cel: strefy nie-prostokątne, strefy na podłodze, zabudowa wystająca na zewnątrz ściany.
- Anty-cel: zmiana wyniku dla projektów bez stref (muszą liczyć się dokładnie jak dziś).

## Podejścia

- **A. Strefa jako trzeci typ `Opening` (wybrane)**: wspólna karta, reducer, schemat i
  walidacja; mało nowego kodu; `Opening` niesie kilka pól ignorowanych przez część typów.
- B. Osobna lista `zones`: czystszy model, ale duplikuje kod otworów.

Wybór użytkownika: A. Głębokość strefy z płytkami = **wnęka** (zagłębienie w ścianie).

## Model

`Opening.type` = `"door" | "window" | "zone"`. Nowe pole `tiled: boolean` (tylko dla `zone`;
nowa strefa domyślnie `tiled: true`). Pola `width`, `height`, `fromWall`, `offset`, `sill`,
`revealDepth`, `tiledReveal` bez zmian; `sill` jest edytowalne dla strefy (jak dla okna).
`revealDepth` domyślnie 0. Nowa fabryka `newOpening("zone", left)`: 90 × 200, `sill` 0, `tiled` true.

## Reguły liczenia (silnik)

1. Region ściany = (prostokąt `0..długość × 0..tileHeight`, **jeśli ściana ma płytki**) ∪ (strefy
   z płytkami) − (drzwi, okna, strefy bez płytek). Suma i różnica przez `polygon-clipping`
   (`wallRegion` w `regions.ts`). Strefy są przycinane do ściany i wysokości pomieszczenia.
2. Ściana z wyłączonym „Kładziemy płytki”, ale ze strefą z płytkami, liczy się **tylko ze stref**.
   Bez takich stref nadal 0 m² (`surfaceReport` nie wychodzi już wcześniej).
3. Tylna ścianka wnęki ma tę samą siatkę płytek co ściana i liczy się jako część regionu.
4. Głębokość > 0 daje pasy ościeża (boki, góra, dół) przez istniejące `revealTiles`:
   dla strefy z płytkami zawsze (przełącznik „Płytki na ościeżu” niedostępny); dla strefy bez
   płytek i okna jak dziś (`tiledReveal`). Pas „dół” strefy liczy się jak parapet okna.
5. Przy `revealDepth` = 0 nie ma pasów.
6. Lista (`listRows`): wiersze „+ strefa” (m² dodane) i „− strefa” (m² odjęte) oraz
   „+ ościeże (strefa)”.
7. Stary kod zakłada `type: "door" | "window"` w `OpeningCut` i `listRows`; po zmianie obsługuje trzeci
   typ.

## Walidacja (`validate.ts`)

- „Otwór wychodzi poza ścianę” obowiązuje też strefy.
- Nakładanie się jest błędem tylko między elementami, które **wycinają** (drzwi, okna,
  strefy bez płytek). Strefa z płytkami może nachodzić na wszystko; drzwi w strefie ją wycinają.
- `tileHeight` ściany nadal ≤ wysokość pomieszczenia; strefa ma własną górną granicę ≤ wysokość pomieszczenia.

## Stan i import

`schema.ts` (`validOpening`) przyjmuje `type: "zone"` i `tiled` (boolean, wymagane dla `zone`).
Brak migracji starych zapisów: stare dane nie mają stref i przechodzą bez zmian.

## Interfejs

- Przycisk „+ Strefa” obok „+ Drzwi” i „+ Okno” (`WallsStep`).
- Karta strefy (`OpeningCard`): nagłówek „Strefa”, przełącznik „Płytki w strefie” (domyślnie
  włączony), te same pola co okno, plus podpowiedź „Górna krawędź: X cm”.
- Rzut ściany (`WallElevation`): strefa z płytkami = jej płytki widać także ponad `tileHeight`
  (bez specjalnego tła); strefa bez płytek = otwór z szarym wypełnieniem i etykietą „strefa”.
  Ściana bez płytek ma nadal swoje tło, a strefy z płytkami rysują się na nim.
- 3D (`scene/build.ts`): strefa bez płytek to otwór (jak okno); strefa z płytkami
  i głębokością > 0 to wnęka z tylną ścianką zagłębioną o `revealDepth` i płytkami na bokach
  oraz górze i dole; strefa z płytkami i głębokością 0 po prostu dokłada płytki do płaszczyzny.

## Do ustalenia przez budującego

- Dokładne kolory i etykiety rzutu strefy (według makiety kalkulatora).
- Czy wnęka w 3D ma też teksturę zdjęcia (pozostaje jak ościeża: bez tekstury).

## Ryzyka

- `surfaceReport` ma wczesne wyjście dla `!ws.tiled`, które trzeba zastąpić regułą 2.
- Region ściany używany jest w kilku miejscach (liczenie płytek, SVG, 3D); wszystkie
  muszą dostać ten sam region z jednej funkcji.
