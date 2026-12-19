import { floorArea } from "../engine/shape";
import type { Layout } from "../engine/results";
import type { Project, WallId } from "../engine/types";
import type { Issue } from "../engine/validate";
import type { Action } from "../state/reducer";
import { formatNumber } from "./NumberField";
import { Step, type StepFold } from "./Step";
import { TilesFields } from "./TilesStep";
import { WallBlock, wallSummary } from "./WallsStep";

/** What the room sketch has selected: one wall, or the floor. */
export type Picked = WallId | "floor";

interface Props extends StepFold { project: Project; issues: Issue[]; layout: Layout; picked: Picked; dispatch(a: Action): void }

/** Collapsed header line: the picked surface. */
export function surfaceSummary(project: Project, picked: Picked): string {
  return picked === "floor" ? "Podłoga" : wallSummary(project, picked);
}

/** Step 2: everything about the surface picked on the sketch; walls share one tile set, always shown below the wall. */
export function SurfaceStep({ project, issues, layout, picked, dispatch, open, onToggle }: Props) {
  const area = floorArea(project.shape) / 10000;
  return (
    <Step n={2} title="Powierzchnia" summary={surfaceSummary(project, picked)} open={open} onToggle={onToggle}>
      {picked === "floor" ? (
        <>
          <div className="wall-line"><b>Podłoga</b>
            {Number.isFinite(area) && <span className="dims">{formatNumber(Math.round(area * 100) / 100)} m²</span>}</div>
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
