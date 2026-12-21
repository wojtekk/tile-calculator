import { useEffect, useRef, useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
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

const TYPES: { type: Opening["type"]; labelKey: string; noteKey: string; Icon: () => ReactElement }[] = [
  { type: "door", labelKey: "walls.typeDoor", noteKey: "walls.noteDoor", Icon: DoorIcon },
  { type: "window", labelKey: "walls.typeWindow", noteKey: "walls.noteWindow", Icon: WindowIcon },
  { type: "zone", labelKey: "walls.typeZone", noteKey: "walls.noteZone", Icon: ZoneIcon },
];
const typeOf = (o: Opening) => TYPES.find(x => x.type === o.type)!;

/** One wall: a "Tiles up to [h]" line with a reset to the default height, then its openings as tags that unfold into cards. */
export function WallBlock({ project, issues, wallId, dispatch }: Props) {
  const { t } = useTranslation();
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
  // Esc backs out of the type picker, like the cancel button.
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
      <div className="tile-line">
        <label className="toggle" title={t("walls.tiledOnWall")}>
          <input type="checkbox" checked={wall.tiled} aria-label={t("walls.tiledOnWall")}
            onChange={e => dispatch({ type: "setWall", wallId, patch: { tiled: e.target.checked } })} />
          {t("walls.tilesTo")}</label>
        <span className="h-field"><NumberField value={wall.tileHeight} unit="cm" min={0.1} invalid={!!heightIssue}
          onChange={v => { if (v !== null) dispatch({ type: "setWall", wallId, patch: { tileHeight: v } }); }} /></span>
        {wall.customHeight
          ? <button type="button" className="reset" title={t("walls.resetHeight")}
              onClick={() => dispatch({ type: "resetWallHeight", wallId })}>
              <UndoIcon />{formatNumber(project.defaultTileHeight)} cm</button>
          : <span className="reset-state" title={t("walls.defaultHeight")}><UndoIcon /></span>}
      </div>
      {heightIssue && <p className="warn">{t(heightIssue.msg.key, heightIssue.msg.params ?? {})}</p>}
      <HeightSuggest tileHeight={wall.tileHeight} roomHeight={roomHeight} tiles={project.wallTiles}
        onPick={v => dispatch({ type: "setWall", wallId, patch: { tileHeight: v } })} />

      <div className="op-row">
        <span className="lbl">{t("walls.openings")}</span>
        <span className="op-tags">
          {wall.openings.length === 0 && <span className="none">{t("walls.none")}</span>}
          {wall.openings.map(o => {
            const { Icon, labelKey } = typeOf(o);
            return (
              <button key={o.id} type="button" className="op-tag" aria-expanded={o.id === openId}
                aria-label={`${t(labelKey)} ${formatNumber(o.width)} × ${formatNumber(o.height)}`}
                onClick={() => setOpenId(o.id === openId ? null : o.id)}>
                <Icon />{formatNumber(o.width)} × {formatNumber(o.height)}</button>
            );
          })}
        </span>
        <button type="button" className="btn link op-add" aria-expanded={picking} onClick={() => setPicking(!picking)}>
          {picking ? t("walls.cancel") : t("walls.add")}</button>
      </div>
      {picking && (
        <div className="op-pick" role="group" aria-label={t("walls.whatToAdd")}>
          {TYPES.map(({ type, labelKey, noteKey, Icon }) => (
            <button key={type} type="button" onClick={() => dispatch({ type: "addOpening", wallId, openingType: type })}>
              <Icon />{t(labelKey)}<small>{t(noteKey)}</small></button>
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
            <p className="hint">{t("walls.entryHint")}</p>}
        </>
      )}
    </>
  );
}
