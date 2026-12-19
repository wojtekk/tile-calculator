import type { ReactNode } from "react";

export type StageView = "iso" | "wall" | "floor" | "list" | "cost";

const TABS: { id: StageView; label: string }[] = [
  { id: "iso", label: "3D" }, { id: "wall", label: "Ściana" }, { id: "floor", label: "Podłoga" },
  { id: "list", label: "Lista" }, { id: "cost", label: "Kosztorys" },
];

interface Props { view: StageView; onView(v: StageView): void; children?: ReactNode }

/** View tabs plus the canvas for the selected view (rendered as the `stage` grid's bar and canvas rows). */
export function Stage({ view, onView, children }: Props) {
  const table = view === "list" || view === "cost";
  return (
    <>
      <div className="stage-bar">
        <div className="viewnav" role="group" aria-label="Widok">
          <div className="seg">
            {TABS.map(t => (
              <button key={t.id} type="button" aria-pressed={view === t.id} onClick={() => onView(t.id)}>{t.label}</button>
            ))}
          </div>
        </div>
        <div className="legend">
          <span><i style={{ background: "#fff" }} />Cała płytka</span>
          <span><i style={{ background: "#DCE2F2" }} />Docinka</span>
          <span><i style={{ background: "#fff", border: "2px solid #D0342C" }} />Wąski pasek</span>
          <span><i style={{ background: "#ffffff" }} />Ściana bez płytek</span>
        </div>
      </div>
      <div className={"canvas" + (view === "iso" ? " iso" : "") + (table ? " is-list" : "")}>{children}</div>
    </>
  );
}
