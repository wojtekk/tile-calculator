import { wallSegments } from "../engine/shape";
import type { Project, WallId } from "../engine/types";
import { formatNumber } from "./NumberField";
import { fitPlan } from "./ShapeSchema";

interface Props { project: Project; selected: WallId; onSelect(id: WallId): void }

/** Clickable room plan: each wall is a hit area with its letter; walls without tiles are dashed. */
export function WallPicker({ project, selected, onSelect }: Props) {
  const segs = wallSegments(project.shape);
  const P = fitPlan(segs.map(s => s.a), 200, 200, 24);
  return (
    <svg viewBox="0 0 200 200" aria-label="Plan ścian — kliknij ścianę">
      <polygon points={segs.map(s => P(s.a).join(",")).join(" ")} fill="#fff" />
      {segs.filter(s => s.out.every(Number.isFinite)).map(s => {
        const [x1, y1] = P(s.a), [x2, y2] = P(s.b);
        const sel = s.id === selected, w = project.walls[s.id];
        // A wall switched off still looks active while it has a tiled zone.
        const off = w?.tiled === false && !w.openings.some(o => o.type === "zone" && o.tiled !== false);
        const pick = () => onSelect(s.id);
        return (
          <g key={s.id}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className="edge-hit" role="button" tabIndex={0}
              aria-label={`Ściana ${s.id}`} aria-pressed={sel} onClick={pick}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>
              <title>{`${s.id} · ${formatNumber(s.length)} cm`}</title>
            </line>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className="edge" stroke={sel ? "#1E3A9E" : off ? "#A9B1B5" : "#22272B"}
              strokeWidth={sel ? 3.5 : 1.5} strokeDasharray={off && !sel ? "4 3" : "none"} strokeLinecap="round"
              pointerEvents="none" />
            <text x={(x1 + x2) / 2 + s.out[0] * 8} y={(y1 + y2) / 2 + s.out[1] * 8 + 3} textAnchor="middle" fontSize={9}
              fontWeight={sel ? 700 : 500} fill={sel ? "#1E3A9E" : "#69737A"} fontFamily="Archivo" style={{ cursor: "pointer" }}
              onClick={pick}>{s.id}</text>
          </g>
        );
      })}
    </svg>
  );
}
