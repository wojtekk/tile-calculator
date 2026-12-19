import { Fragment } from "react";
import { pickEntryDoor } from "../engine/entry";
import { neighbours, wallSegments } from "../engine/shape";
import type { Issue } from "../engine/validate";
import type { Project, WallId } from "../engine/types";
import type { Action } from "../state/reducer";
import { HeightSuggest } from "./HeightSuggest";
import { DoorIcon, WindowIcon, ZoneIcon } from "./icons";
import { formatNumber, NumberField } from "./NumberField";
import { OpeningCard } from "./OpeningCard";
import { Step, type StepFold } from "./Step";

interface Props extends StepFold { project: Project; issues: Issue[]; wallId: WallId; dispatch(a: Action): void }

/** Collapsed header line: the selected wall and its length. */
export function wallSummary(project: Project, wallId: WallId): string {
  const seg = wallSegments(project.shape).find(s => s.id === wallId);
  return seg ? `Ściana ${wallId}, ${formatNumber(seg.length)} cm` : "";
}

export function WallsStep({ project, issues, wallId, dispatch, open, onToggle }: Props) {
  const seg = wallSegments(project.shape).find(s => s.id === wallId);
  const wall = project.walls[wallId];
  if (!seg || !wall) return null;
  const { roomHeight } = project.shape;
  const wallIssues = issues.filter(i => i.scope === "wall" && i.wallId === wallId);
  const heightIssue = wallIssues.find(i => i.field === "tileHeight");
  const nb = neighbours(project.shape, wallId);
  const pickedId = pickEntryDoor(project)?.opening.id;
  const entryPinned = project.entryDoorId !== null && pickedId === project.entryDoorId;
  return (
    <Step n={2} title="Ściany" summary={wallSummary(project, wallId)} open={open} onToggle={onToggle}>
      <div className="wall-head"><b>Ściana {wallId}</b><span>{formatNumber(seg.length)} cm</span></div>
      <label className="toggle"><input type="checkbox" checked={wall.tiled}
        onChange={e => dispatch({ type: "setWall", wallId, patch: { tiled: e.target.checked } })} /> Kładziemy płytki na tej ścianie</label>
      <label className="f" style={{ maxWidth: 170 }}>Płytki do wysokości
        <NumberField value={wall.tileHeight} unit="cm" min={0.1} invalid={!!heightIssue}
          onChange={v => { if (v !== null) dispatch({ type: "setWall", wallId, patch: { tileHeight: v } }); }} />
      </label>
      {heightIssue && <p className="warn">{heightIssue.message}</p>}
      <div className="def-note">
        {wall.customHeight
          ? <button type="button" className="btn link" onClick={() => dispatch({ type: "resetWallHeight", wallId })}>
              Przywróć domyślną ({formatNumber(project.defaultTileHeight)} cm)</button>
          : <span>domyślna</span>}
      </div>
      <HeightSuggest tileHeight={wall.tileHeight} roomHeight={roomHeight} tiles={project.wallTiles}
        onPick={v => dispatch({ type: "setWall", wallId, patch: { tileHeight: v } })} />

      {wall.openings.map(o => (
        <Fragment key={o.id}>
          <OpeningCard opening={o} neighbours={nb}
            issues={wallIssues.filter(i => i.openingId === o.id)}
            onChange={patch => dispatch({ type: "updateOpening", wallId, openingId: o.id, patch })}
            onRemove={() => dispatch({ type: "removeOpening", wallId, openingId: o.id })}
            entry={project.entryDoorId === o.id}
            onEntryChange={o.type === "door"
              ? on => dispatch({ type: "setEntryDoor", id: on ? o.id : null }) : undefined} />
          {o.type === "door" && !entryPinned && pickedId === o.id &&
            <p className="hint">Używane jako wejściowe, dopóki nie wskażesz innych drzwi.</p>}
        </Fragment>
      ))}
      <div className="add">
        <button type="button" className="btn icon" onClick={() => dispatch({ type: "addOpening", wallId, openingType: "door" })}>
          <DoorIcon />Drzwi</button>
        <button type="button" className="btn icon" onClick={() => dispatch({ type: "addOpening", wallId, openingType: "window" })}>
          <WindowIcon />Okno</button>
        <button type="button" className="btn icon" onClick={() => dispatch({ type: "addOpening", wallId, openingType: "zone" })}>
          <ZoneIcon />Strefa</button>
      </div>
    </Step>
  );
}
