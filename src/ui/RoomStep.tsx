import { useTranslation } from "react-i18next";
import { msgId, uniqueMsgs } from "../engine/msg";
import type { Issue } from "../engine/validate";
import { inputDims } from "../engine/shape";
import type { Project, ShapeKind } from "../engine/types";
import type { Action } from "../state/reducer";
import { HeightSuggest } from "./HeightSuggest";
import { SHAPE_PATHS } from "./icons";
import { NumberField } from "./NumberField";
import { Step, type StepFold } from "./Step";

const SHAPES: { kind: ShapeKind; label: string }[] = [
  { kind: "rect", label: "Prostokąt" }, { kind: "L", label: "Litera L" }, { kind: "T", label: "Litera T" },
];
const TOO_HIGH = "Wysokość płytek nie może przekraczać wysokości pomieszczenia.";

/** Collapsed header line: shape, the two main dimensions, room height. */
export function roomSummary({ shape }: Project): string {
  const [a, b] = inputDims(shape.kind);
  const kind = SHAPES.find(s => s.kind === shape.kind)?.label ?? "";
  return `${kind}, ${shape.dims[a.id]}×${shape.dims[b.id]}, h ${shape.roomHeight}`;
}

interface Props extends StepFold { project: Project; issues: Issue[]; dispatch(a: Action): void }

export function RoomStep({ project, issues, dispatch, open, onToggle }: Props) {
  const { shape, defaultTileHeight } = project;
  const { t } = useTranslation();
  const shapeIssues = issues.filter(i => i.scope === "shape");
  const bad = (field: string) => shapeIssues.some(i => i.field === field);
  const defaultTooHigh = defaultTileHeight > shape.roomHeight;
  return (
    <Step title="Pomieszczenie" summary={roomSummary(project)} open={open} onToggle={onToggle}>
      <div className="shapes" role="group" aria-label="Kształt">
        {SHAPES.map(s => (
          <button key={s.kind} type="button" className="shape" aria-pressed={shape.kind === s.kind}
            onClick={() => { if (shape.kind !== s.kind) dispatch({ type: "setShapeKind", kind: s.kind }); }}>
            <svg viewBox="0 0 44 34"><path d={SHAPE_PATHS[s.kind]} /></svg>{s.label}
          </button>
        ))}
      </div>
      <div className="grid2">
          {inputDims(shape.kind).map(d => (
            <label key={d.id} className="f"><span><b>{d.id}</b> {d.label}</span>
              <NumberField value={shape.dims[d.id]} unit="cm" min={0.1} invalid={bad(d.id)}
                onChange={v => { if (v !== null) dispatch({ type: "setDim", key: d.id, value: v }); }} />
            </label>
          ))}
          <label className="f">Wysokość pomieszczenia
            <NumberField value={shape.roomHeight} unit="cm" min={0.1} invalid={bad("roomHeight")}
              onChange={v => { if (v !== null) dispatch({ type: "setRoomHeight", value: v }); }} />
          </label>
          <label className="f">Płytki do wysokości
            <NumberField value={defaultTileHeight} unit="cm" min={0.1} invalid={defaultTooHigh}
              onChange={v => { if (v !== null) dispatch({ type: "setDefaultTileHeight", value: v }); }} />
          </label>
      </div>
      {uniqueMsgs(shapeIssues.map(i => i.msg)).map(m => <p key={msgId(m)} className="warn shape-issues">{t(m.key, m.params ?? {})}</p>)}
      {defaultTooHigh && <p className="warn">{TOO_HIGH}</p>}
      <HeightSuggest tileHeight={defaultTileHeight} roomHeight={shape.roomHeight} tiles={project.wallTiles}
        onPick={v => dispatch({ type: "setDefaultTileHeight", value: v })} />
    </Step>
  );
}
