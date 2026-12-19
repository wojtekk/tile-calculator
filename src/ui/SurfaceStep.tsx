import { surfaceReport } from "../engine/areas";
import { m2 } from "../engine/format";
import type { Layout } from "../engine/results";
import type { Project, WallId } from "../engine/types";
import type { Issue } from "../engine/validate";
import type { Action } from "../state/reducer";
import { SurfaceIcon } from "./icons";
import { formatNumber } from "./NumberField";
import { Step, type StepFold } from "./Step";
import { TilesFields } from "./TilesStep";
import { WallBlock } from "./WallsStep";

/** What the room sketch has selected: one wall, or the floor. */
export type Picked = WallId | "floor";

interface Props extends StepFold { project: Project; issues: Issue[]; layout: Layout; picked: Picked; dispatch(a: Action): void }

/** Section title: the picked surface, its size (a wall: length × room height; the floor: outline) and tiled area. */
export function surfaceTitle(project: Project, picked: Picked): { name: string; dims: string } {
  const r = surfaceReport(project);
  const dims = (w: number, h: number) => `${formatNumber(w)} × ${formatNumber(h)} cm`;
  if (picked === "floor") return { name: "Podłoga", dims: `${dims(r.floorBox.w, r.floorBox.h)} · ${m2(r.floor)} m²` };
  const wall = r.walls.find(w => w.id === picked);
  if (!wall) return { name: "Powierzchnia", dims: "" };
  const head = dims(wall.length, project.shape.roomHeight);
  return { name: "Ściana", dims: wall.tiled ? `${head} · ${m2(wall.net)} m²` : head };
}

/** Step 2: everything about the surface picked on the sketch; walls share one tile set, always shown below the wall. */
export function SurfaceStep({ project, issues, layout, picked, dispatch, open, onToggle }: Props) {
  const t = surfaceTitle(project, picked);
  return (
    <Step icon={<SurfaceIcon />} title={<span className="surface-title">{t.name}<span className="dims">{t.dims}</span></span>} open={open} onToggle={onToggle}>
      {picked === "floor" ? (
        <>
          <TilesFields project={project} issues={issues} layout={layout} surface="floor" dispatch={dispatch} />
        </>
      ) : (
        <>
          <WallBlock key={picked} project={project} issues={issues} wallId={picked} dispatch={dispatch} />
          <h3 className="tiles-head">Płytki na wszystkich ścianach</h3>
          <TilesFields project={project} issues={issues} layout={layout} surface="wall" dispatch={dispatch} />
        </>
      )}
    </Step>
  );
}
