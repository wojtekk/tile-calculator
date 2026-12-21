import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export type StageView = "iso" | "wall" | "floor" | "list" | "cost";

const TABS: { id: StageView; labelKey: string }[] = [
  { id: "iso", labelKey: "stage.tab3d" }, { id: "wall", labelKey: "stage.tabWall" }, { id: "floor", labelKey: "stage.tabFloor" },
  { id: "list", labelKey: "stage.tabList" }, { id: "cost", labelKey: "stage.tabCost" },
];

interface Props { view: StageView; onView(v: StageView): void; children?: ReactNode }

/** View tabs plus the canvas for the selected view (rendered as the `stage` grid's bar and canvas rows). */
export function Stage({ view, onView, children }: Props) {
  const { t } = useTranslation();
  const table = view === "list" || view === "cost";
  return (
    <>
      <div className="stage-bar">
        <div className="viewnav" role="group" aria-label={t("stage.view")}>
          <div className="seg">
            {TABS.map(tab => (
              <button key={tab.id} type="button" aria-pressed={view === tab.id} onClick={() => onView(tab.id)}>{t(tab.labelKey)}</button>
            ))}
          </div>
        </div>
        <div className="legend">
          <span><i style={{ background: "#fff" }} />{t("stage.legendWhole")}</span>
          <span><i style={{ background: "#DCE2F2" }} />{t("stage.legendCut")}</span>
          <span><i style={{ background: "#fff", border: "2px solid #D0342C" }} />{t("stage.legendNarrow")}</span>
          <span><i style={{ background: "#ffffff" }} />{t("stage.legendBare")}</span>
        </div>
      </div>
      <div className={"canvas" + (view === "iso" ? " iso" : "") + (table ? " is-list" : "")}>{children}</div>
    </>
  );
}
