# Opcje układania płytek — projekt

Data: 2026-12-19. Status: do akceptacji.

## Cel i powód

Dziś punkt startowy siatki płytek to jedno pole „Start” (od środka / od lewego narożnika). Nie zależy od drzwi ani od tego,
co widać z wejścia. Użytkownik chce stosować dobre praktyki układania (zaczynać od ściany z drzwiami wejściowymi, nie
zostawiać wąskich pasków) i mieć nad nimi kontrolę: widzieć listę zasad, włączać je, wyłączać i ustawiać ich kolejność.

Efekt dla użytkownika: pełne płytki przy progu, docinki przy przeciwległej ścianie, brak pasków węższych niż ⅓ płytki
tam, gdzie da się ich uniknąć.

## Zakres

W zakresie:
- panel „Opcje układania” w kroku „Płytki”, osobna lista dla Podłogi i dla Ścian,
- zasady jako pola wyboru, z kolejnością zmienianą strzałkami ▲▼,
- silnik: kaskada zasad wyznaczająca początek siatki na każdej osi (układ „Prosto”),
- pole „Drzwi wejściowe” na karcie drzwi,
- zapis ustawień w projekcie, zgodność ze starymi zapisami,
- ta sama siatka w widoku 2D, w 3D i w obliczeniach (dziś `build.ts` liczy początek osobno).

Poza zakresem:
- układy „Karo” i „Jodełka” (zasady działają tylko dla „Prosto”; w panelu są wtedy nieaktywne z podpisem),
- przeciąganie myszą (drag-and-drop),
- wyrównanie fug przez próg do sąsiedniego pomieszczenia (aplikacja go nie zna; zostaje jako podpowiedź tekstowa),
- węższe paski wewnątrz wcięć L i T (zasada „bez wąskich pasków” patrzy tylko na końce obrysu),
- ręczne przesunięcie siatki o dowolną wartość.

Anty-cel: zmiana wyników istniejących, zapisanych projektów bez wiedzy użytkownika.

## Podejścia

1. **Kaskada priorytetów (wybrane).** Włączone zasady są stosowane od góry listy. Zasada „zajmuje” oś tylko wtedy, gdy
   faktycznie ją zmienia. Kolejność daje użytkownik. Wynik jest przewidywalny, a UI może napisać, co zastosowano.
2. Punktacja kandydatów: elastyczna, ale wynik trudno przewidzieć i wytłumaczyć, a drobna edycja może go przestawić.
3. Presety zamiast pól wyboru: prostsze, ale nie dają wyboru i zaznaczania pojedynczych zasad.

## Zasady (wersja 1)

Wspólny model: dla układu „Prosto” silnik zaczyna od **bazy** (dotychczasowe pole „Start”: dla podłogi środek lub róg
na obu osiach, dla ścian pion zawsze od podłogi, poziom wg „Start”). Potem przechodzi listę zasad od góry. Każda
włączona zasada może ustawić początek na osiach, które nie są jeszcze zajęte. Zajęta oś nie jest już zmieniana.

| Id | Powierzchnia | Nazwa w panelu | Domyślnie |
|----|--------------|----------------|-----------|
| `doorWall` | podłoga | Zacznij od ściany z drzwiami wejściowymi | włączona |
| `noNarrow` | podłoga, ściany | Unikaj wąskich pasków (< ⅓ płytki) | włączona |
| `viewAxis` | podłoga | Wyśrodkuj na osi widoku od drzwi | wyłączona |
| `wallsMatchFloor` | ściany | Pionowe fugi ścian w linii z fugami podłogi | wyłączona |

Domyślna kolejność podłogi: `doorWall`, `noNarrow`, `viewAxis`. Ścian: `noNarrow`, `wallsMatchFloor`.

### `doorWall`
Ściana drzwi wejściowych wyznacza oś prostopadłą do siebie. Siatka ma krawędź płytki dokładnie na linii tej ściany:
początek = współrzędna ściany, gdy wnętrze jest po stronie rosnących współrzędnych, a gdy po przeciwnej, początek =
współrzędna − rozmiar płytki. Kierunek wnętrza wynika z `Segment.out`. Działa też dla wewnętrznych ścian L i T (linia
tej ściany, nie obrys). Bez drzwi zasada nic nie zmienia.

### `noNarrow`
Dla każdej niezajętej osi sprawdza końce obrysu przy bazowym początku. Jeśli któryś kawałek byłby węższy niż ⅓ płytki
(ten sam próg co `narrowPieces` w `count.ts`), wybiera spośród kandydatów (środek płytki, środek fugi, róg) pierwszego,
który spełnia próg na obu końcach. Gdy żaden go nie spełnia, bierze tego z najszerszym najwęższym kawałkiem. Zajmuje oś
tylko wtedy, gdy zmienia początek. Dla ścian dotyczy tylko osi poziomej (pion zawsze od podłogi).

### `viewAxis`
Oś równoległa do ściany drzwi: środek płytki trafia na linię przez środek drzwi wejściowych, prostopadłą do ściany.
Położenie drzwi wzdłuż ściany wynika z `offset` i `fromWall`. Nie koliduje z `doorWall`, bo zajmuje inną oś. Zajmuje
ją, więc zasady niżej (np. `noNarrow`) jej nie ruszą.

### `wallsMatchFloor`
Fuga ściany najbliższa bazowemu początkowi (środek lub narożnik wg „Start”) pada na fugę podłogi przy tej ścianie (po obliczeniu początku podłogi). Pełne
wyrównanie wzdłuż całej ściany zachodzi tylko, gdy podziałka płytek ścian i podłogi jest ta sama. Przy innej podziałce
wyrównana jest tylko ta fuga, a panel mówi to w podpowiedzi pod polem. To najbardziej ryzykowna zasada w wersji 1;
w planie ma osobne zadanie na końcu, żeby dało się ją odciąć.

### Podpowiedź (nie zasada)
„Fugi w linii przez próg” jest tekstem pod listą: „Jeśli w korytarzu jest ta sama płytka, ustaw start tak, by fugi
przechodziły przez próg.” Nie ma pola wyboru, bo aplikacja nie zna sąsiedniego pomieszczenia.

## Model danych

W `Project`: `layoutRules: { floor: RuleState[]; wall: RuleState[] }`, gdzie `RuleState = { id: RuleId; on: boolean }`.
Kolejność tablicy to kolejność stosowania. Oraz `entryDoorId: string | null` (id otworu typu `door`).

- `entryDoorId = null` oznacza pierwsze drzwi: najpierw wg ściany (A, B, …), potem wg kolejności na ścianie.
- Gdy `entryDoorId` wskazuje usunięty otwór, silnik traktuje go jak `null`. Usunięcie drzwi czyści pole w reduktorze.
- Pole „Drzwi wejściowe” na karcie drzwi ustawia `entryDoorId` na to id. Odznaczenie wraca do `null`.
- Wersja projektu zostaje 1. `parseProject` przyjmuje projekt bez `layoutRules`.

Zgodność ze starymi zapisami: **brak `layoutRules` w zapisie oznacza wszystkie zasady wyłączone**, żeby zapisane
projekty nie zmieniły wyniku. Nowe projekty (`defaultProject`) dostają ustawienia domyślne z tabeli.

## Silnik

- Nowy moduł `src/engine/layout/rules.ts`: czysta funkcja `planOrigins(box, t, surface, ctx)` zwraca
  `{ x0, y0, applied: RuleId[] }`. `ctx` niesie zasady, drzwi wejściowe (ściana jako `Segment` i środek wzdłuż niej)
  oraz początek podłogi (dla `wallsMatchFloor`).
- `layoutTiles` przyjmuje `ctx` i używa `planOrigins` dla układu „Prosto”. Pozostałe układy bez zmian.
- `results.ts` buduje `ctx` i zapisuje `applied` w `SurfaceLayout`, żeby UI mogło pokazać „Zastosowano: …”.
- `viz/scene/build.ts` (linia z `axisOrigin(0, seg.length, …)`) przechodzi na ten sam plan, żeby 3D zgadzało się
  z widokiem 2D i liczeniem.
- Podłoga jest liczona przed ścianami, bo `wallsMatchFloor` potrzebuje jej początku.

## Interfejs

W kroku „Płytki”, pod polem „Start”, rozwijany blok „Opcje układania” dla wybranej powierzchni:

```
Opcje układania                                   ▾
 ▲▼ [✔] Zacznij od ściany z drzwiami wejściowymi
 ▲▼ [✔] Unikaj wąskich pasków (< ⅓ płytki)
 ▲▼ [ ] Wyśrodkuj na osi widoku od drzwi
 Zastosowano: od ściany z drzwiami, bez wąskich pasków
 Podpowiedź: jeśli w korytarzu jest ta sama płytka, ...
```

- Strzałka na skraju listy jest wyłączona (`disabled`), każda ma `aria-label` („Przesuń wyżej: …”).
- Pole „Start” zostaje jako baza. Podpis: „używane, gdy żadna zasada nie ma zastosowania”.
- Wiersz „Zastosowano” pokazuje tylko zasady, które coś zmieniły. Brak drzwi: „Brak drzwi — zasady o drzwiach pominięte.”
- Przy układzie „Karo” i „Jodełka” blok jest nieaktywny z podpisem „Dotyczy układu Prosto”.
- Karta drzwi dostaje pole wyboru „Drzwi wejściowe”.

## Decyzje podjęte przeze mnie (do sprawdzenia)

- Strzałki ▲▼ zamiast przeciągania.
- Osobne listy dla podłogi i ścian.
- Zapisy bez `layoutRules` = wszystko wyłączone.
- „Fugi przez próg” jako podpowiedź, nie zasada.
- Domyślne włączone: `doorWall`, `noNarrow`. Reszta wyłączona.
- Domyślne drzwi wejściowe: pierwsze na liście.
- `wallsMatchFloor` w wersji 1, ale jako ostatnie zadanie planu (do odcięcia).

## Co zostaje wykonawcy

- Dokładny algorytm kandydatów w `noNarrow` w granicach opisanych wyżej.
- Teksty podpowiedzi i etykiet pomocniczych.
- Zaktualizowanie testów, które przypinają liczbę płytek dla `defaultProject`, jeśli nowe domyślne zasady ją zmienią.
  Wynik pól powierzchni (`wallsNet` 198929, podłoga 46564) nie może się zmienić.
