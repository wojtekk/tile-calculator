import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { surfaceReport } from "../engine/areas";
import type { Layout } from "../engine/results";
import type { Project, WallId } from "../engine/types";
import type { Issue } from "../engine/validate";
import { currentFmt } from "../i18n/format";
import type { Action } from "../state/reducer";
import { formatNumber } from "./NumberField";
import { Step, type StepFold } from "./Step";
import { TilesFields } from "./TilesStep";
import { WallBlock } from "./WallsStep";

/** What the room sketch has selected: one wall, or the floor. */
export type Picked = WallId | "floor";

interface Props extends StepFold { project: Project; issues: Issue[]; layout: Layout; picked: Picked; dispatch(a: Action): void }

/** Section title: the picked surface, its size (a wall: length × room height; the floor: outline) and tiled area.
 *  Text in the current language; the component calling it must subscribe to language changes (SurfaceStep does). */
export function surfaceTitle(project: Project, picked: Picked): { name: string; dims: string } {
  const r = surfaceReport(project);
  const m2 = (cm2: number) => `${currentFmt().m2(cm2)} ${i18n.t("units.m2")}`;
  const dims = (w: number, h: number) => `${formatNumber(w)} × ${formatNumber(h)} cm`;
  if (picked === "floor") return { name: i18n.t("list.floor"), dims: `${dims(r.floorBox.w, r.floorBox.h)} · ${m2(r.floor)}` };
  const wall = r.walls.find(w => w.id === picked);
  if (!wall) return { name: i18n.t("surface.generic"), dims: "" };
  const head = dims(wall.length, project.shape.roomHeight);
  return { name: i18n.t("surface.wall"), dims: wall.tiled ? `${head} · ${m2(wall.net)}` : head };
}

/** Step 2: everything about the surface picked on the sketch; walls share one tile set, always shown below the wall. */
export function SurfaceStep({ project, issues, layout, picked, dispatch, open, onToggle }: Props) {
  const { t } = useTranslation();
  const title = surfaceTitle(project, picked);
  return (
    <Step title={<span className="surface-title">{title.name}<span className="dims">{title.dims}</span></span>} open={open} onToggle={onToggle}>
      {picked === "floor" ? (
        <>
          <TilesFields project={project} issues={issues} layout={layout} surface="floor" dispatch={dispatch} />
        </>
      ) : (
        <>
          <WallBlock key={picked} project={project} issues={issues} wallId={picked} dispatch={dispatch} />
          <h3 className="tiles-head">{t("surface.allWallsTiles")}</h3>
          <TilesFields project={project} issues={issues} layout={layout} surface="wall" dispatch={dispatch} />
        </>
      )}
    </Step>
  );
}
