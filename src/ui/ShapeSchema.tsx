import { inputDims, wallSegments } from "../engine/shape";
import type { Pt, Shape } from "../engine/types";

/** Fits points into W x H with padding; shared by the schema and the wall picker. */
export function fitPlan(pts: Pt[], W: number, H: number, pad: number) {
  const mx = Math.max(...pts.map(q => q[0])), my = Math.max(...pts.map(q => q[1]));
  const k = mx > 0 && my > 0 ? Math.min((W - 2 * pad) / mx, (H - 2 * pad) / my) : 1;
  const ox = (W - mx * k) / 2, oy = (H - my * k) / 2;
  return (q: Pt): Pt => [ox + q[0] * k, oy + q[1] * k];
}

/** Room outline with all wall letters: entered dimensions in bold cobalt, derived ones in grey. */
export function ShapeSchema({ shape }: { shape: Shape }) {
  const segs = wallSegments(shape);
  const P = fitPlan(segs.map(s => s.a), 110, 100, 16);
  const given = new Set(inputDims(shape.kind).map(d => d.id));
  return (
    <svg viewBox="0 0 110 100" aria-label="Schemat wymiarów">
      <polygon points={segs.map(s => P(s.a).join(",")).join(" ")} fill="#fff" />
      {segs.filter(s => s.out.every(Number.isFinite)).map(s => {
        const [x1, y1] = P(s.a), [x2, y2] = P(s.b);
        const isGiven = given.has(s.id);
        return (
          <g key={s.id}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#22272B" strokeWidth={1.5} />
            <text x={(x1 + x2) / 2 + s.out[0] * 9} y={(y1 + y2) / 2 + s.out[1] * 9 + 3} textAnchor="middle" fontSize={9}
              fontWeight={isGiven ? 700 : 500} fill={isGiven ? "#1E3A9E" : "#69737A"} fontFamily="Archivo">{s.id}</text>
          </g>
        );
      })}
    </svg>
  );
}
