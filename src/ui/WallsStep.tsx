import { useEffect, useRef, useState, type ReactElement } from "react";
import { pickEntryDoor } from "../engine/entry";
import { neighbours, wallSegments } from "../engine/shape";
import type { Issue } from "../engine/validate";
import type { Opening, Project, WallId } from "../engine/types";
import type { Action } from "../state/reducer";
import { HeightSuggest } from "./HeightSuggest";
import { DoorIcon, UndoIcon, WindowIcon, ZoneIcon } from "./icons";
import { formatNumber, NumberField } from "./NumberField";
import { OpeningCard } from "./OpeningCard";

interface Props { project: Project; issues: Issue[]; wallId: WallId; dispatch(a: Action): void }

/** Collapsed header line: the selected wall and its length. */
export function wallSummary(project: Project, wallId: WallId): string {
  const seg = wallSegments(project.shape).find(s => s.id === wallId);
  return seg ? `Ściana, ${formatNumber(seg.length)} cm` : "";
}

const TYPES: { type: Opening["type"]; label: string; note: string; Icon: () => ReactElement }[] = [
  { type: "door", label: "Drzwi", note: "bez płytek", Icon: DoorIcon },
  { type: "window", label: "Okno", note: "płytki wokół", Icon: WindowIcon },
  { type: "zone", label: "Strefa", note: "osobny wzór", Icon: ZoneIcon },
];
const typeOf = (o: Opening) => TYPES.find(t => t.type === o.type)!;

/** One wall: header (length × room height), a "Płytki do [h]" line with a reset to the default height, then its openings as tags that unfold into cards. */
export function WallBlock({ project, issues, wallId, dispatch }: Props) {
  const [picking, setPicking] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const wall = project.walls[wallId];
  const ids = wall ? wall.openings.map(o => o.id) : [];
  // A freshly added opening unfolds at once, so its size can be entered.
  const seen = useRef(ids);
  useEffect(() => {
    const added = ids.find(id => !seen.current.includes(id));
    seen.current = ids;
    if (added) { setOpenId(added); setPicking(false); }
  });
  // Esc backs out of the type picker, like the "Anuluj" button.
  useEffect(() => {
    if (!picking) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPicking(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [picking]);
  const seg = wallSegments(project.shape).find(s => s.id === wallId);
  if (!seg || !wall) return null;
  const { roomHeight } = project.shape;
  const wallIssues = issues.filter(i => i.scope === "wall" && i.wallId === wallId);
  const heightIssue = wallIssues.find(i => i.field === "tileHeight");
  const nb = neighbours(project.shape, wallId);
  const pickedId = pickEntryDoor(project)?.opening.id;
  const entryPinned = project.entryDoorId !== null && pickedId === project.entryDoorId;
  const open = wall.openings.find(o => o.id === openId);
  const Edit = open && typeOf(open);
  return (
    <>
      <div className="wall-line">
        <b>Ściana</b>
        <span className="dims">{formatNumber(seg.length)} × {formatNumber(roomHeight)} cm</span>
      </div>
      <div className="tile-line">
        <label className="toggle" title="Kładziemy płytki na tej ścianie">
          <input type="checkbox" checked={wall.tiled} aria-label="Kładziemy płytki na tej ścianie"
            onChange={e => dispatch({ type: "setWall", wallId, patch: { tiled: e.target.checked } })} />
          Płytki do</label>
        <span className="h-field"><NumberField value={wall.tileHeight} unit="cm" min={0.1} invalid={!!heightIssue}
          onChange={v => { if (v !== null) dispatch({ type: "setWall", wallId, patch: { tileHeight: v } }); }} /></span>
        {wall.customHeight
          ? <button type="button" className="reset" title="Przywróć wysokość domyślną"
              onClick={() => dispatch({ type: "resetWallHeight", wallId })}>
              <UndoIcon />{formatNumber(project.defaultTileHeight)} cm</button>
          : <span className="reset-state">domyślna</span>}
      </div>
      {heightIssue && <p className="warn">{heightIssue.message}</p>}
      <HeightSuggest tileHeight={wall.tileHeight} roomHeight={roomHeight} tiles={project.wallTiles}
        onPick={v => dispatch({ type: "setWall", wallId, patch: { tileHeight: v } })} />

      <div className="op-row">
        <span className="lbl">Otwory</span>
        <span className="op-tags">
          {wall.openings.length === 0 && <span className="none">brak</span>}
          {wall.openings.map(o => {
            const { Icon, label } = typeOf(o);
            return (
              <button key={o.id} type="button" className="op-tag" aria-expanded={o.id === openId}
                aria-label={`${label} ${formatNumber(o.width)} × ${formatNumber(o.height)}`}
                onClick={() => setOpenId(o.id === openId ? null : o.id)}>
                <Icon />{formatNumber(o.width)} × {formatNumber(o.height)}</button>
            );
          })}
        </span>
        <button type="button" className="btn link op-add" aria-expanded={picking} onClick={() => setPicking(!picking)}>
          {picking ? "✕ Anuluj" : "+ Dodaj"}</button>
      </div>
      {picking && (
        <div className="op-pick" role="group" aria-label="Co dodać?">
          {TYPES.map(({ type, label, note, Icon }) => (
            <button key={type} type="button" onClick={() => dispatch({ type: "addOpening", wallId, openingType: type })}>
              <Icon />{label}<small>{note}</small></button>
          ))}
        </div>
      )}
      {open && Edit && (
        <>
          <OpeningCard key={open.id} opening={open} neighbours={nb}
            issues={wallIssues.filter(i => i.openingId === open.id)}
            onChange={patch => dispatch({ type: "updateOpening", wallId, openingId: open.id, patch })}
            onRemove={() => { setOpenId(null); dispatch({ type: "removeOpening", wallId, openingId: open.id }); }}
            entry={project.entryDoorId === open.id}
            onEntryChange={open.type === "door"
              ? on => dispatch({ type: "setEntryDoor", id: on ? open.id : null }) : undefined} />
          {open.type === "door" && !entryPinned && pickedId === open.id &&
            <p className="hint">Używane jako wejściowe, dopóki nie wskażesz innych drzwi.</p>}
        </>
      )}
    </>
  );
}
