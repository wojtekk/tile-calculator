import { useTranslation } from "react-i18next";
import type { Project, WallId } from "../engine/types";
import type { Action } from "../state/reducer";
import { RotateIcon } from "./icons";
import { WallPicker } from "./WallPicker";

interface Props { project: Project; selected: WallId | "floor"; onSelect(id: WallId | "floor"): void; dispatch(a: Action): void }

/** The one room sketch above all sections: click a wall or the floor to pick it, rotate the room with the round button. */
export function PlanSketch({ project, selected, onSelect, dispatch }: Props) {
  const { t } = useTranslation();
  return (
    <div className="wallplan schema">
      <WallPicker project={project} selected={selected} onSelect={onSelect} />
      <button type="button" className="rotate" title={t("plan.rotateTitle")} aria-label={t("plan.rotateLabel")}
        onClick={() => dispatch({ type: "rotate" })}><RotateIcon /></button>
    </div>
  );
}
