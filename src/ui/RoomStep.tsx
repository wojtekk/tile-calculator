import type { Issue } from "../engine/validate";
import { inputDims } from "../engine/shape";
import type { Project, ShapeKind } from "../engine/types";
import type { Action } from "../state/reducer";
import { HeightSuggest } from "./HeightSuggest";
import { RotateIcon, SHAPE_PATHS } from "./icons";
import { NumberField } from "./NumberField";
import { ShapeSchema } from "./ShapeSchema";

const SHAPES: { kind: ShapeKind; label: string }[] = [
  { kind: "rect", label: "Prostokąt" }, { kind: "L", label: "Litera L" }, { kind: "T", label: "Litera T" },
];
const TOO_HIGH = "Wysokość płytek nie może przekraczać wysokości pomieszczenia.";

interface Props { project: Project; issues: Issue[]; dispatch(a: Action): void }

export function RoomStep({ project, issues, dispatch }: Props) {
  const { shape, defaultTileHeight } = project;
  const shapeIssues = issues.filter(i => i.scope === "shape");
  const bad = (field: string) => shapeIssues.some(i => i.field === field);
  const defaultTooHigh = defaultTileHeight > shape.roomHeight;
  return (
    <section className="step">
      <h2><span className="n">1</span>Pomieszczenie</h2>
      <div className="shapes" role="group" aria-label="Kształt">
        {SHAPES.map(s => (
          <button key={s.kind} type="button" className="shape" aria-pressed={shape.kind === s.kind}
            onClick={() => { if (shape.kind !== s.kind) dispatch({ type: "setShapeKind", kind: s.kind }); }}>
            <svg viewBox="0 0 44 34"><path d={SHAPE_PATHS[s.kind]} /></svg>{s.label}
          </button>
        ))}
      </div>
      <div className="dims">
        <div className="schema">
          <ShapeSchema shape={shape} />
          <button type="button" className="rotate" title="Obróć o 90°" aria-label="Obróć kształt o 90°"
            onClick={() => dispatch({ type: "rotate" })}><RotateIcon /></button>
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
        </div>
      </div>
      {[...new Set(shapeIssues.map(i => i.message))].map(m => <p key={m} className="warn shape-issues">{m}</p>)}
      <label className="f" style={{ maxWidth: 220, marginTop: 12 }}>Płytki do wysokości (domyślnie)
        <NumberField value={defaultTileHeight} unit="cm" min={0.1} invalid={defaultTooHigh}
          onChange={v => { if (v !== null) dispatch({ type: "setDefaultTileHeight", value: v }); }} />
      </label>
      {defaultTooHigh && <p className="warn">{TOO_HIGH}</p>}
      <HeightSuggest tileHeight={defaultTileHeight} roomHeight={shape.roomHeight} tiles={project.wallTiles}
        onPick={v => dispatch({ type: "setDefaultTileHeight", value: v })} />
    </section>
  );
}
