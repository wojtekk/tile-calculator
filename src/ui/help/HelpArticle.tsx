import { useEffect, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { RuleId } from "../../engine/types";
import { ruleLabel } from "../LayoutOptions";
import { AreaDiagram, DoorWallDiagram, LayoutDiagram, NoNarrowDiagram, OffcutDiagram, ViewAxisDiagram, WallsMatchFloorDiagram } from "./diagrams";
import type { HelpSection } from "./HelpContext";

const RULES: { id: RuleId; textKey: string; Diagram: () => React.JSX.Element }[] = [
  { id: "doorWall", Diagram: DoorWallDiagram, textKey: "help.ruleDoorWall" },
  { id: "noNarrow", Diagram: NoNarrowDiagram, textKey: "help.ruleNoNarrow" },
  { id: "viewAxis", Diagram: ViewAxisDiagram, textKey: "help.ruleViewAxis" },
  { id: "wallsMatchFloor", Diagram: WallsMatchFloorDiagram, textKey: "help.ruleWallsMatchFloor" },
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

  const b = { b: <b /> };
  return (
    <div className="modal-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal help-article" role="dialog" aria-modal="true" aria-label={t("help.ariaLabel")} ref={modal}>
        <div className="help-head">
          <h2>{t("help.title")}</h2>
          <button type="button" className="help-close" aria-label={t("help.close")} ref={closeBtn} onClick={onClose}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>
        <section id="help-methods">
          <h3>{t("help.methodsTitle")}</h3>
          <figure><AreaDiagram />
            <figcaption><Trans i18nKey="help.area" components={b} /></figcaption>
          </figure>
          <figure><LayoutDiagram />
            <figcaption><Trans i18nKey="help.layout" components={b} /></figcaption>
          </figure>
          <figure><OffcutDiagram />
            <figcaption><Trans i18nKey="help.offcut" components={b} /></figcaption></figure>
          <h3>{t("help.whyTitle")}</h3>
          <ul>
            <li>{t("help.why1")}</li>
            <li>{t("help.why2")}</li>
            <li>{t("help.why3")}</li>
          </ul>
        </section>
        <section id="help-options">
          <h3>{t("help.optionsTitle")}</h3>
          <p>{t("help.optionsIntro")}</p>
          {RULES.map(({ id, textKey, Diagram }) => (
            <figure key={id}><Diagram />
              <figcaption><b>{ruleLabel(t, id)}.</b> {t(textKey)}</figcaption>
            </figure>
          ))}
          <p><Trans i18nKey="help.start" components={b} /></p>
          <p><Trans i18nKey="help.startVertical" components={b} /></p>
        </section>
      </div>
    </div>
  );
}
