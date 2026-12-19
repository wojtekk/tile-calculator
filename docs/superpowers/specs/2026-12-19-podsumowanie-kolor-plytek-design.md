# Podsumowanie płytek w kolorze płytek — projekt (krótki)

## Cel i powód
Dolny obszar wyników („Ściany", „Podłoga") ma stałe kolory (kobalt, grafit), więc nie widać, o które płytki chodzi. Dodatkowo kwadratowy kafel 140 px jest za duży: przy wąskim ekranie ucina tekst. Kafel ma przyjąć kolor płytek danej powierzchni i zająć mniej miejsca.

## Cele
- Tło nagłówka podsumowania = `look.tileColor` płytek tej powierzchni (ściany: `wallTiles.look`, podłoga: `floorTiles.look`).
- Tekst na nim biały albo czarny, zależnie od tego, który daje wyższy kontrast WCAG z kolorem tła. Przy środkowych szarościach, gdzie żaden nie osiąga 4,5:1, dodać subtelny cień tekstu.
- Układ nie ucina tekstu na wąskim ekranie (do 320 px): elementy zawijają się, nic nie ma stałej szerokości.
- Niższy obszar niż dziś.

## Nie-cele
- Brak zdjęcia płytki w tle (tekst na zdjęciu słabo się czyta). Używamy samego koloru.
- Bez zmian w obliczeniach ani w treści liczb. Zmienia się tylko wygląd i układ.

## Podejścia (rozważone)
- A. Mały kolorowy kafel z liczbą plus lista obok. Zachowuje „płytkowy" charakter, zajmuje najwięcej miejsca.
- **B. Kolorowy pasek z nazwą i liczbą, pod nim zawijane plakietki z pozycjami. Wybrane przez użytkownika.** Kolor jest największy, zawijanie rozwiązuje ucinanie.
- C. Jedna tabela. Najgęstsza, ale kolor prawie niewidoczny.

## Projekt wariantu B
- Dwie karty obok siebie (`.results`, 1 kolumna poniżej istniejącego punktu przełamania), każda:
  - **Pasek** w kolorze płytek: po lewej nazwa („Ściany" / „Podłoga"), po prawej liczba sztuk z `szt.` i tekst opakowań (`packsText`). Pasek zawija się, gdy brakuje miejsca.
  - **Plakietki** pod paskiem, zawijane (`flex-wrap`): Do kupienia, Klej, Fuga, Netto, Z ułożenia, całe/docinane, ościeża (tylko gdy > 0), Z powierzchni, Różnica metod. Etykiety i wartości jak w dzisiejszej liście `facts`.
  - Ostrzeżenia (`warn`) i stan błędu (`—` plus komunikaty) pod plakietkami. Stan błędu zachowuje kolor płytek na pasku.
- Tooltip „Z ułożenia + N % na stłuczki" zostaje na liczbie sztuk.
- Kontrast: funkcja czysta `readableOn(hex): "#fff" | "#111"` (luminancja względna WCAG), z testem jednostkowym; kolory spoza `#rrggbb` (np. błędne dane z zapisu) dają bezpieczny domyślny wynik, nie wyjątek.
- Wygląd kafla (fuga wokół, delikatny połysk) można zachować na pasku, jeśli nie zabiera wysokości. To decyzja wykonawcy.

## Ograniczenia
- Zgodność zapisów: bez zmian w schemacie projektu.
- Stack jak dotąd: React 19, TS strict, Vitest.
- Bez zależności.

## Moje decyzje (do sprawdzenia)
- Kolor tekstu: wybór czerni/bieli liczbą, nie stały próg jasności.
- Mimo wcześniejszego „umiejscowienie" (wiadomość urwana) zakładam, że nie chodziło o przeniesienie obszaru w inne miejsce ekranu. Zostaje pod sceną.
- Plakietki zamiast listy dwukolumnowej: wszystkie pozycje z dzisiejszej listy zostają widoczne, bez „Szczegółów".

## Zostawione wykonawcy
- Dokładne odstępy, rozmiary czcionek, punkt przełamania.
- Czy pasek zachowuje efekt szkliwa.
- Nazwy klas CSS.
