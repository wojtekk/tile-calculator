import { memo } from "react";
import { bboxOf, outline, wallSegments } from "../engine/shape";
import type { SurfaceLayout } from "../engine/results";
import type { Look, Shape } from "../engine/types";
import { CUT, INK, NARROW, PENCIL, VIEW_H, VIEW_W, edgeLabel, fitFrame, polyPath } from "./svg";

interface Props { shape: Shape; layout: SurfaceLayout | null; look: Look }

const FONT = "Archivo, sans-serif";

/** Floor from above (x right, y down for the outline; layout polygons are y up and are flipped by the frame). */
export const FloorPlan = memo(function FloorPlan({ shape, layout, look }: Props) {
  const ring = outline(shape);
  const box = bboxOf(ring);
  const f = fitFrame(box.w, box.h, { l: 70, r: 70, t: 40, b: 70 });
  const P = ([x, y]: [number, number]): [number, number] => [f.X(x), f.Y(box.h - y)];
  const pts = ring.map(q => P(q).join(",")).join(" ");
  const narrow = new Set(layout?.narrow.map(p => p.poly));
  return (
    <>
      <div className="caption"><b>Podłoga</b> · rzut z góry</div>
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label="Podłoga">
        {layout ? (
          <>
            <polygon points={pts} fill={look.groutColor} />
            <g>
              {layout.pieces.map((p, i) => (
                <path key={i} data-piece={p.whole ? "whole" : "cut"} d={polyPath(f, p.poly)} fillRule="evenodd"
                  fill={p.whole ? look.tileColor : CUT} />
              ))}
            </g>
            <g fill="none" stroke={NARROW} strokeWidth={2}>
              {layout.pieces.filter(p => narrow.has(p.poly)).map((p, i) => (
                <path key={i} data-narrow d={polyPath(f, p.poly)} fillRule="evenodd" />
              ))}
            </g>
          </>
        ) : (
          <>
            <polygon points={pts} fill="#F4F6F6" />
            <text x={VIEW_W / 2} y={VIEW_H - 24} textAnchor="middle" fontSize={15} fill={PENCIL} fontFamily={FONT}>
              Nie da się ułożyć płytek. Popraw dane oznaczone w formularzu.
            </text>
          </>
        )}
        <polygon points={pts} fill="none" stroke={INK} strokeWidth={2} />
        {wallSegments(shape).map(w => {
          const [x, y] = edgeLabel(P(w.a), P(w.b), w.out, 16);
          return (
            <text key={w.id} x={x} y={y + 4} textAnchor="middle" fontSize={12} fill={PENCIL} fontFamily={FONT}>{w.id}</text>
          );
        })}
      </svg>
    </>
  );
});
