# Start ścian od góry — projekt

Data: 2026-12-19. Status: do akceptacji. Rozmiar: mała zmiana.

## Cel i powód

Dziś płytki na ścianach zawsze zaczynają się od podłogi: pierwszy rząd jest cały, docinek wypada u góry. Użytkownik chce
móc to odwrócić: pełne płytki u góry, gdzie są lepiej widoczne, a docinek na dole (przy podłodze, za listwą, wanną,
meblami). Opcja dotyczy całego projektu (wszystkich ścian naraz), nie pojedynczej ściany.

## Zakres

W zakresie:
- pole „Start w pionie” przy płytkach ścian: „od podłogi” (domyślnie) / „od góry”,
- silnik: dla ścian w układzie „Prosto” początek siatki w pionie liczony od górnej krawędzi płytkowanego obszaru ściany,
- ta sama siatka w widoku 2D, 3D i w obliczeniach (wszystko idzie przez `layoutPlan`),
- zapis w projekcie, zgodność ze starymi zapisami,
- aktualizacja artykułu pomocy „Jak liczymy płytki”.

Poza zakresem:
- podłoga (nie ma „góry”), układy „Karo” i „Jodełka” (docinki wychodzą tam na każdej krawędzi),
- ustawienie per ściana,
- zasada „bez wąskich pasków” w pionie (dziś też jej tam nie ma).

Anty-cel: zmiana wyników zapisanych projektów bez wiedzy użytkownika.

## Podejścia

1. **Pole w ustawieniach płytek ścian (wybrane).** Jedna lista wyboru obok „Start”. Proste, zgodne z „dla całości”,
   bo ustawienia płytek ścian są wspólne dla wszystkich ścian.
2. Zasada na liście „Opcje układania”: lista ma kolejność i priorytety, a w pionie na ścianie nic z tą opcją nie
   konkuruje, więc kolejność byłaby pozorna.
3. Przełącznik per ściana: wprost sprzeczny z prośbą.

## Decyzje

- Model: `TileSettings.startV?: "floor" | "top"`, opcjonalne (brak = `"floor"`), jak `cutMargin`. Używane tylko w
  `wallTiles`; walidacja w `schema.ts` przyjmuje brak, `"floor"` i `"top"`.
- Silnik (`planOrigins`, `rules.ts`): dla `surface === "wall"` i `startV === "top"` pionowy początek
  `y0 = box.maxY - h`, czyli górna krawędź górnego rzędu leży na górnej krawędzi obszaru płytkowania. Dla „od podłogi”
  bez zmian (`y0 = box.minY`). „Góra” to górna krawędź płytek na danej ścianie (wysokość płytek tej ściany, także
  nadpisana), nie sufit.
- Interfejs (`TilesStep.tsx`): lista „Start w pionie” widoczna tylko dla ścian; przy układzie innym niż „Prosto”
  nieaktywna z podpisem „Dotyczy układu Prosto”.
- Wyniki: liczba płytek i docinków może się nieco zmienić przy otworach (inne płytki wypadają w docinki); to oczekiwane.
- Pomoc: zdanie w sekcji o opcjach układania; rysunek tylko jeśli istniejący diagram da się tanio rozszerzyć.

## Dla wykonawcy

- Testy: silnik (`y0` dla „od góry”, brak zmiany dla „od podłogi”, brak wpływu dla podłogi i dla „Karo”/„Jodełki”),
  schema (stary zapis bez pola, wartość spoza listy odrzucona), UI (pole widoczne tylko dla ścian).
- Wysokość ściany niepodzielna przez płytkę: docinek ma ten sam rozmiar u góry i u dołu, zmienia się tylko miejsce.
