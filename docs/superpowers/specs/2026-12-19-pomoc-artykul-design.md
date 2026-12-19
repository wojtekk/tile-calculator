# Pomoc: artykuł o układaniu i liczeniu płytek

## Po co
Użytkownik widzi w wynikach „Różnica metod" i panel „Opcje układania", ale nie wie, skąd biorą się liczby ani co robią zasady. Krótka pomoc z rysunkami ma to wyjaśnić tam, gdzie pojawia się pytanie.

## Cele
- Jedna warstwa (okno) z krótkim artykułem, prostym językiem, tylko o najważniejszych zasadach.
- Rysunki, które pokazują zasadę na małym planie, bez czytania wzorów.
- Wejście z trzech miejsc: ikona „?" w nagłówku, przy „Opcje układania" i przy wynikach (obok „Różnica metod"). Dwie ostatnie otwierają artykuł od razu przy właściwej części.

## Nie-cele
- Brak edytowalnej treści, brak wyszukiwania, brak wielu artykułów.
- Brak zmian w obliczeniach i w samych opcjach układania.
- Brak plików graficznych: rysunki to małe schematy SVG w kodzie.

## Podejścia (moja decyzja, bo wybrałeś tylko miejsce ikon)
1. **Okno modalne w stylu istniejącego (`.modal`), treść jako komponenty React (polecam).** Pasuje do aplikacji, rysunki są ostre, tekst i rysunki trzymają się razem, łatwo testować.
2. Natywny element `<dialog>`. Mniej kodu na fokus, ale inny wygląd i gorsze wsparcie w testach (jsdom).
3. Panel boczny. Zasłania podgląd 3D i słabo działa na wąskim ekranie.

## Zachowanie
- Ikona „?" to przycisk z opisem „Pomoc: …". Kliknięcie otwiera okno i przewija do części: nagłówek → od początku, opcje układania → „Opcje układania", wyniki → „Dlaczego dwie liczby".
- Zamknięcie: przycisk „Zamknij", klawisz Esc, kliknięcie w tło. Fokus wraca na ikonę, z której otwarto.
- Stan to tylko „otwarte / która część"; nic nie trafia do projektu ani do zapisu.

## Treść (szkic, ~1 ekran na część)
**1. Dwie metody liczenia**
- Z powierzchni: powierzchnia netto plus zapas, podzielona przez pole jednej płytki z fugą, zaokrąglona w górę. *Rysunek: pole podzielone na równe płytki.*
- Z ułożenia: program rozkłada płytki na ścianach i podłodze i liczy każdą sztukę, także uciętą (ucięta płytka zużywa całą), do tego ościeża i stłuczki. *Rysunek: układ z zaznaczonymi docinkami przy brzegu.*

**2. Dlaczego wyniki się różnią**
- Docinki przy krawędziach, wąskie paski, ościeża, inne zapasy (zapas w jednej metodzie, stłuczki w drugiej).
- „Do kupienia" liczymy z ułożenia, bo ono zna rzeczywiste cięcia. Wynik z powierzchni to kontrola: duża różnica oznacza, że układ ma dużo docinków.

**3. Opcje układania** (tylko układ Prosto; wyższa opcja ma pierwszeństwo)
- Zacznij od ściany z drzwiami: pełna płytka zaczyna się przy progu (podłoga). *Rysunek: pokój z drzwiami i pierwszym rzędem pełnych płytek.*
- Wyśrodkuj na osi widoku od drzwi: wzór symetryczny względem osi wejścia (podłoga). *Rysunek: oś od drzwi i symetryczne docinki po obu stronach.*
- Unikaj wąskich pasków: przesuwa start, gdy brzeg dawałby pasek węższy niż ⅓ płytki. *Rysunek: przed i po.*
- Pionowe fugi ścian w linii z fugami podłogi (ściany). *Rysunek: fugi ściany przedłużają fugi podłogi.*
- Start „od środka" / „od lewego narożnika" działa, gdy żadna opcja nie wyznacza startu.

## Ograniczenia i decyzje wykonawcze (moje)
- Teksty części 3 muszą zgadzać się z nazwami opcji z panelu (te same etykiety).
- Rysunki mają stały rozmiar względem szerokości okna i czytelne podpisy; bez animacji.
- Okno przewija się, gdy jest wyższe niż ekran; na wąskim ekranie rysunki są pod tekstem.

## Zakres testów
- Okno renderuje wszystkie części i etykiety opcji zgodne z panelem.
- Ikona z częścią otwiera właściwą część; Esc i „Zamknij" zamykają; fokus wraca.
- Trzy ikony są obecne (nagłówek, panel, wyniki).
