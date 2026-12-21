import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { RuleId } from "../../engine/types";
import { ruleLabel } from "../LayoutOptions";
import { AreaDiagram, DoorWallDiagram, LayoutDiagram, NoNarrowDiagram, OffcutDiagram, ViewAxisDiagram, WallsMatchFloorDiagram } from "./diagrams";
import type { HelpSection } from "./HelpContext";

const RULES: { id: RuleId; text: string; Diagram: () => React.JSX.Element }[] = [
  { id: "doorWall", Diagram: DoorWallDiagram,
    text: "Przy drzwiach płytki są całe, a docinki wypadają przy przeciwległej ścianie, gdzie rzadziej patrzysz. Dotyczy tylko podłogi." },
  { id: "noNarrow", Diagram: NoNarrowDiagram,
    text: "Jeśli przy ścianie wyszedłby pasek węższy niż ⅓ płytki, przesuwamy start. Wąskie paski wyglądają źle i łatwo pękają." },
  { id: "viewAxis", Diagram: ViewAxisDiagram,
    text: "Środek płytki leży na osi, którą widzisz od drzwi. Wzór wygląda wtedy symetrycznie. Dotyczy tylko podłogi." },
  { id: "wallsMatchFloor", Diagram: WallsMatchFloorDiagram,
    text: "Pionowe fugi na ścianie są przedłużeniem fug podłogi. Dotyczy tylko ścian." },
];

const SCROLL_TO: Record<HelpSection, string | null> = { top: null, options: "help-options", results: "help-methods" };

/** Modal article: how tiles are counted and how the layout options work. */
export function HelpArticle({ section, onClose }: { section: HelpSection; onClose(): void }) {
  const { t } = useTranslation();
  const closeBtn = useRef<HTMLButtonElement>(null);
  const modal = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      // The X (Zamknij) button is the only control, so keep focus on it instead of letting Tab reach the page behind.
      else if (e.key === "Tab") { e.preventDefault(); closeBtn.current?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); opener?.focus?.(); };
  }, []);

  useEffect(() => {
    const id = SCROLL_TO[section];
    if (id) document.getElementById(id)?.scrollIntoView?.({ block: "start" });
    else modal.current?.scrollTo?.({ top: 0 });
  }, [section]);

  return (
    <div className="modal-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal help-article" role="dialog" aria-modal="true" aria-label="Pomoc: układanie i liczenie płytek" ref={modal}>
        <div className="help-head">
          <h2>Jak liczymy płytki</h2>
          <button type="button" className="help-close" aria-label="Zamknij" ref={closeBtn} onClick={onClose}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>
        <section id="help-methods">
          <h3>Dwie metody liczenia</h3>
          <figure><AreaDiagram />
            <figcaption><b>Z powierzchni.</b> Dzielimy powierzchnię netto przez wielkość płytki z fugą, dodajemy zapas na odpady i zaokrąglamy w górę.</figcaption>
          </figure>
          <figure><LayoutDiagram />
            <figcaption><b>Z ułożenia.</b> Układamy płytki w pomieszczeniu i liczymy te, które naprawdę leżą: całe i docinane. Dochodzą płytki na ościeżach i zapas na stłuczki.</figcaption>
          </figure>
          <figure><OffcutDiagram />
            <figcaption><b>Resztki.</b> Docinek tniemy z płytki. Jeśli zostanie resztka większa niż inny docinek plus zapas na cięcie, kładziemy ją tam. Tylko w układzie Prosto; w jodełce i karo każdy docinek to osobna płytka.</figcaption></figure>
          <h3>Dlaczego wyniki się różnią</h3>
          <ul>
            <li>Układ uwzględnia docinki i wąskie paski przy ścianach. Metoda z powierzchni ich nie widzi.</li>
            <li>Zapas jest inny: odpady w metodzie z powierzchni, stłuczki w metodzie z ułożenia.</li>
            <li>„Do kupienia” bierzemy z układu. Liczba z powierzchni to kontrola: duża dodatnia różnica oznacza dużo docinków.</li>
          </ul>
        </section>
        <section id="help-options">
          <h3>Opcje układania</h3>
          <p>Działają tylko w układzie Prosto. Wyższa opcja na liście ma pierwszeństwo przed niższą.</p>
          {RULES.map(({ id, text, Diagram }) => (
            <figure key={id}><Diagram />
              <figcaption><b>{ruleLabel(t, id)}.</b> {text}</figcaption>
            </figure>
          ))}
          <p><b>Start.</b> Gdy żadna opcja nie wyznacza startu, płytki układamy od środka albo od lewego narożnika, zgodnie z polem Start.</p>
          <p><b>Start w pionie.</b> Dotyczy ścian. „Od podłogi” (domyślnie): pierwszy rząd jest cały, docinek wypada u góry. „Od góry”: pełne płytki są u góry ściany, gdzie je widać, a docinek na dole, przy podłodze. „Górą” jest górna krawędź płytek na danej ścianie, nie sufit. Tylko w układzie Prosto.</p>
        </section>
      </div>
    </div>
  );
}
