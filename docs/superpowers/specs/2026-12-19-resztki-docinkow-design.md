# Resztki docinków w metodzie „Z ułożenia” — projekt

## Po co

Dziś metoda „Z ułożenia” liczy każdy docinek jako osobną całą płytkę. Glazurnik robi inaczej: jeśli po odcięciu zostaje resztka większa niż kolejny docinek (z zapasem na cięcie), kładzie ją w innym miejscu. Przez to „Do kupienia” jest zawyżone, najbardziej w małych pomieszczeniach, gdzie wiele płytek idzie tylko na wąskie paski przy ścianach. Chcemy liczyć tak jak w praktyce i opisać to w pomocy.

## Cele

- W układzie „Prosto” docinki mogą pochodzić z resztek innych płytek tej samej powierzchni.
- Nowe pole „Zapas na cięcie” w ustawieniach płytek (cm, domyślnie 1). Każda powierzchnia ma własne.
- Wynik pokazuje, ile docinków wyszło z resztek.
- Pomoc opisuje nową zasadę prostym językiem, z rysunkiem.

## Poza zakresem

- Jodełka i karo: każdy docinek dalej zużywa jedną płytkę. Pomoc mówi to wprost.
- Dopasowywanie prawdziwych kształtów (trójkąty, wielokąty).
- Łączenie resztek ze ścian z paskami na ościeżach. Ościeża liczymy jak dziś, bo już dzielą płytki na paski między sobą.
- Rysowanie w widoku 3D lub na rozwinięciu ściany, który docinek pochodzi z której płytki.
- Metoda „Z powierzchni”: bez zmian.

## Czego nie chcemy

- Wyniku zaniżonego względem praktyki. Jeśli coś jest niepewne, liczymy ostrożnie (więcej płytek, nie mniej).
- Łączenia resztek między podłogą a ścianami: to różne płytki.

## Wybrane podejście

Rozważone:

- **A. Tylko „Prosto”, docinki jako prostokąty (wybrane).** Najczęstszy przypadek i najprostsze wyjaśnienie.
- **B. Wszystkie układy, w układzie współrzędnych płytki.** Więcej kodu, a w karo i jodełce prawie nic nie zyskuje, bo prostokąt obejmujący połówkę płytki to cała płytka.
- **C. Prawdziwe kształty.** Odrzucone: trudne, niesprawdzalne i trudne do opisania.

## Zasada liczenia (A)

Dotyczy jednej powierzchni: wszystkie ściany razem albo podłoga. Tylko gdy wzór to „Prosto”.

1. Płytki całe liczymy jak dziś.
2. Każdy docinek zastępujemy prostokątem, który go obejmuje (`bbox` kawałka). Docinki przy skosach liczymy więc ostrożnie.
3. Docinki sortujemy od największego pola do najmniejszego.
4. Każdy docinek kładziemy w pierwszej wolnej resztce, w której się mieści (szerokość ≤ szerokość resztki i wysokość ≤ wysokość resztki). Gdy żadna nie pasuje, otwieramy nową płytkę (resztka = cała płytka w kierunku z ustawienia „pionowo/poziomo”).
5. Resztki nie obracamy o 90°, żeby nie zmieniać kierunku płytki. Obrót o 180° nic nie zmienia w prostokącie, więc jest dozwolony bez dodatkowej logiki.
6. Po położeniu docinka resztka dzieli się cięciem przez całą płytkę („gilotyną”) na dwa prostokąty: pas obok docinka i pas nad nim. Każde cięcie zabiera zapas na cięcie. Gdy docinek ma pełną szerokość lub wysokość resztki, w tym kierunku nie ma cięcia ani straty. Prostokąty o szerokości lub wysokości ≤ 0 odpadają.
7. Kierunek pierwszego cięcia: tak, żeby większy z dwóch nowych prostokątów był jak największy (zostaje użyteczna resztka, a nie dwa wąskie paski).
8. Liczba płytek na docinki = liczba otwartych płytek. „Z ułożenia” = płytki całe + płytki na docinki + płytki na ościeża. Zapas na stłuczki liczymy od tej sumy jak dziś.

Liczba docinków (`cut`) zostaje bez zmian. Nowe pole wyniku `fromOffcuts` = docinki − płytki na docinki.

## Pole „Zapas na cięcie”

- `TileSettings.cutMargin: number`, w cm, domyślnie 1, ≥ 0. Walidacja jak „Na stłuczki” (liczba skończona, nieujemna).
- Stare zapisane projekty i pliki bez tego pola: przyjmujemy 1, zamiast odrzucać projekt.
- W formularzu płytek obok pól zapasu, z etykietą „Zapas na cięcie (z ułożenia)” i jednostką cm. Pokazujemy je tylko dla wzoru „Prosto”, bo tylko tam działa (decyzja projektowa).

## Wynik

- Nowa szara plakietka „Z resztek” z liczbą docinków, które wyszły z resztek. Pokazywana tylko, gdy ta liczba jest większa od 0 (decyzja projektowa).
- „Całe / docinane” bez zmian.

## Pomoc

- Opis „Z ułożenia”: zamiast „Każda docięta zużywa całą płytkę” zdanie w rodzaju: „Docinek tniemy z płytki. Jeśli zostanie resztka większa niż inny docinek plus zapas na cięcie, kładziemy ją tam. Tylko przy układzie Prosto”.
- Mały rysunek: jedna płytka podzielona na pasek przy lewej ścianie i pasek przy prawej, z zaznaczonym rzazem.
- Lista „Dlaczego wyniki się różnią” zostaje, z drobną korektą słów, jeśli przestanie pasować.

## Dla wykonawcy

- Gdzie umieścić pakowanie (osobny moduł w `src/engine`, np. `offcuts.ts`) i jak nazwać funkcję.
- Tolerancja przy porównaniu wymiarów (kawałki z obcinania wielokątów mogą mieć 1e-7 różnicy).
- Dokładne brzmienie tekstów w pomocy i podpowiedzi pod polem.
