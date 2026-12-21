import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { msgId, uniqueMsgs } from "../engine/msg";
import type { Issue } from "../engine/validate";
import { inputDims } from "../engine/shape";
import type { Project, ShapeKind } from "../engine/types";
import type { Action } from "../state/reducer";
import { HeightSuggest } from "./HeightSuggest";
import { SHAPE_PATHS } from "./icons";
import { formatNumber, NumberField } from "./NumberField";
import { Step, type StepFold } from "./Step";

const SHAPES: { kind: ShapeKind; labelKey: string }[] = [
  { kind: "rect", labelKey: "room.shapeRect" }, { kind: "L", labelKey: "room.shapeL" }, { kind: "T", labelKey: "room.shapeT" },
];

/** Collapsed header line: shape, the two main dimensions, room height. Text in the current language; the component calling it must subscribe to language changes (RoomStep does). */
export function roomSummary({ shape }: Project): string {
  const [a, b] = inputDims(shape.kind);
  const kind = i18n.t(SHAPES.find(s => s.kind === shape.kind)?.labelKey ?? "room.shapeRect");
  return i18n.t("room.summary", { kind, a: formatNumber(shape.dims[a.id]), b: formatNumber(shape.dims[b.id]), h: formatNumber(shape.roomHeight) });
}

interface Props extends StepFold { project: Project; issues: Issue[]; dispatch(a: Action): void }

export function RoomStep({ project, issues, dispatch, open, onToggle }: Props) {
  const { shape, defaultTileHeight } = project;
  const { t } = useTranslation();
  const shapeIssues = issues.filter(i => i.scope === "shape");
  const bad = (field: string) => shapeIssues.some(i => i.field === field);
  const defaultTooHigh = defaultTileHeight > shape.roomHeight;
  return (
    <Step title={t("room.title")} summary={roomSummary(project)} open={open} onToggle={onToggle}>
      <div className="shapes" role="group" aria-label={t("room.shapeGroup")}>
        {SHAPES.map(s => (
          <button key={s.kind} type="button" className="shape" aria-pressed={shape.kind === s.kind}
            onClick={() => { if (shape.kind !== s.kind) dispatch({ type: "setShapeKind", kind: s.kind }); }}>
            <svg viewBox="0 0 44 34"><path d={SHAPE_PATHS[s.kind]} /></svg>{t(s.labelKey)}
          </button>
        ))}
      </div>
      <div className="grid2">
          {inputDims(shape.kind).map(d => (
            <label key={d.id} className="f"><span><b>{d.id}</b> {t(d.labelKey)}</span>
              <NumberField value={shape.dims[d.id]} unit="cm" min={0.1} invalid={bad(d.id)}
                onChange={v => { if (v !== null) dispatch({ type: "setDim", key: d.id, value: v }); }} />
            </label>
          ))}
          <label className="f">{t("room.height")}
            <NumberField value={shape.roomHeight} unit="cm" min={0.1} invalid={bad("roomHeight")}
              onChange={v => { if (v !== null) dispatch({ type: "setRoomHeight", value: v }); }} />
          </label>
          <label className="f">{t("room.tileHeight")}
            <NumberField value={defaultTileHeight} unit="cm" min={0.1} invalid={defaultTooHigh}
              onChange={v => { if (v !== null) dispatch({ type: "setDefaultTileHeight", value: v }); }} />
          </label>
      </div>
      {uniqueMsgs(shapeIssues.map(i => i.msg)).map(m => <p key={msgId(m)} className="warn shape-issues">{t(m.key, m.params ?? {})}</p>)}
      {defaultTooHigh && <p className="warn">{t("errors.tileHeightAboveRoom")}</p>}
      <HeightSuggest tileHeight={defaultTileHeight} roomHeight={shape.roomHeight} tiles={project.wallTiles}
        onPick={v => dispatch({ type: "setDefaultTileHeight", value: v })} />
    </Step>
  );
}
