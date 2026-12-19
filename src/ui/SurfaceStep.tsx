import { useState } from "react";
import { floorArea } from "../engine/shape";
import type { Layout } from "../engine/results";
import type { Project, WallId } from "../engine/types";
import type { Issue } from "../engine/validate";
import type { Action } from "../state/reducer";
import { formatNumber } from "./NumberField";
import { Step, type StepFold } from "./Step";
import { TilesFields, tilesSummary } from "./TilesStep";
import { WallBlock, wallSummary } from "./WallsStep";

/** What the room sketch has selected: one wall, or the floor. */
export type Picked = WallId | "floor";

interface Props extends StepFold { project: Project; issues: Issue[]; layout: Layout; picked: Picked; dispatch(a: Action): void }

/** Collapsed header line: the picked surface. */
export function surfaceSummary(project: Project, picked: Picked): string {
  return picked === "floor" ? "Podłoga" : wallSummary(project, picked);
}

/** Step 2: everything about the surface picked on the sketch; walls share one tile set, kept in a fold. */
export function SurfaceStep({ project, issues, layout, picked, dispatch, open, onToggle }: Props) {
  const [tilesOpen, setTilesOpen] = useState(false);
  const wallTileIssue = issues.some(i => i.scope === "tiles" && i.surface === "wall");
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
          <button type="button" className="fold-row" aria-expanded={tilesOpen} onClick={() => setTilesOpen(!tilesOpen)}>
            <span>Płytki na wszystkich ścianach</span>
            <span className={wallTileIssue ? "sum warn-text" : "sum"}>{wallTileIssue ? "sprawdź ustawienia" : tilesSummary(project)}</span>
            <span className="chev" aria-hidden="true">{tilesOpen ? "▾" : "▸"}</span>
          </button>
          {tilesOpen && <TilesFields project={project} issues={issues} layout={layout} surface="wall" dispatch={dispatch} />}
        </>
      )}
    </Step>
  );
}
