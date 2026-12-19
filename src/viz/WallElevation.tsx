import { memo } from "react";
import type { WallSurface } from "../engine/areas";
import type { SurfaceLayout } from "../engine/results";
import type { Look } from "../engine/types";
import { CUT, COBALT, INK, NARROW, OPENING_FILL, PENCIL, VIEW_H, VIEW_W, cm, fitFrame, polyPath } from "./svg";

interface Props { wall: WallSurface; layout: SurfaceLayout | undefined; roomHeight: number; look: Look; wallColor: string }

const FONT = "Archivo, sans-serif";

/** Wall seen from inside the room: x from the left end, y up from the floor. Draws the polygons computed by computeLayout. */
export const WallElevation = memo(function WallElevation({ wall, layout, roomHeight, look, wallColor }: Props) {
  const caption = (
    <div className="caption"><b>Ściana {wall.id}</b> · rzut od środka pomieszczenia · {cm(wall.length)} × {cm(roomHeight)} cm</div>
  );
  const f = fitFrame(wall.length, roomHeight, { l: 70, r: 120, t: 20, b: 60 });
  const { X, Y, sc } = f;
  const tH = wall.tileHeight;
  const frame = <rect x={X(0)} y={Y(roomHeight)} width={wall.length * sc} height={roomHeight * sc} fill="none" stroke={INK} strokeWidth={1.5} />;
  const backdrop = <rect x={X(0)} y={Y(roomHeight)} width={wall.length * sc} height={roomHeight * sc} fill={wallColor} />;
  const note = (text: string) => (
    <text x={VIEW_W / 2} y={VIEW_H / 2} textAnchor="middle" fontSize={15} fill={PENCIL} fontFamily={FONT}>{text}</text>
  );

  if (!wall.tiled || !layout) {
    return (
      <>
        {caption}
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={`Ściana ${wall.id}`}>
          {backdrop}{frame}
          {note(wall.tiled ? "Nie da się ułożyć płytek. Popraw dane oznaczone w formularzu." : "Na tej ścianie nie kładziesz płytek")}
        </svg>
      </>
    );
  }

  const narrow = new Set(layout.narrow.map(p => p.poly));
  return (
    <>
      {caption}
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={`Ściana ${wall.id}`}>
        {backdrop}
        <rect x={X(0)} y={Y(tH)} width={wall.length * sc} height={tH * sc} fill={look.groutColor} />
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
        {wall.cuts.map(c => (
          <g key={c.openingId}>
            <rect x={X(c.x)} y={Y(c.sill + c.height)} width={c.width * sc} height={c.height * sc} fill={OPENING_FILL} stroke={INK} strokeWidth={1.5} />
            <text x={X(c.x + c.width / 2)} y={Y(c.sill + c.height / 2)} textAnchor="middle" fontSize={12} fill={PENCIL} fontFamily={FONT}>
              {c.type === "door" ? "drzwi" : "okno"} {cm(c.width)} × {cm(c.height)}
            </text>
            <text x={X(c.x + c.width / 2)} y={Y(c.sill + c.height / 2) + 15} textAnchor="middle" fontSize={11} fill={PENCIL} fontFamily={FONT}>
              od lewej {cm(c.x)}, od podłogi {cm(c.sill)}
            </text>
          </g>
        ))}
        <line x1={X(0) - 8} x2={X(wall.length) + 8} y1={Y(tH)} y2={Y(tH)} stroke={COBALT} strokeDasharray="4 3" />
        <text x={X(wall.length) + 12} y={Y(tH) + 4} fontSize={12} fill={COBALT} fontFamily={FONT} fontWeight={600}>płytki do {cm(tH)} cm</text>
        {frame}
        <line x1={X(0)} x2={X(wall.length)} y1={Y(0) + 24} y2={Y(0) + 24} stroke={PENCIL} />
        <text x={X(wall.length / 2)} y={Y(0) + 40} textAnchor="middle" fontSize={12} fill={PENCIL} fontFamily={FONT}>{cm(wall.length)} cm</text>
        <line x1={X(0) - 24} x2={X(0) - 24} y1={Y(0)} y2={Y(roomHeight)} stroke={PENCIL} />
        <text transform={`translate(${X(0) - 30} ${Y(roomHeight / 2)}) rotate(-90)`} textAnchor="middle" fontSize={12} fill={PENCIL} fontFamily={FONT}>
          {cm(roomHeight)} cm
        </text>
      </svg>
    </>
  );
});
