import { memo } from "react";
import { Trans, useTranslation } from "react-i18next";
import { bboxOf, outline, wallSegments } from "../engine/shape";
import type { SurfaceLayout } from "../engine/results";
import type { Shape, TileSettings } from "../engine/types";
import { PieceLayers } from "./PieceLayers";
import { INK, PENCIL, VIEW_H, VIEW_W, edgeLabel, fitFrame } from "./svg";

interface Props { shape: Shape; layout: SurfaceLayout | null; tiles: TileSettings }

const FONT = "Archivo, sans-serif";

/** Floor from above (x right, y down for the outline; layout polygons are y up and are flipped by the frame). */
export const FloorPlan = memo(function FloorPlan({ shape, layout, tiles }: Props) {
  const { t } = useTranslation();
  const ring = outline(shape);
  const box = bboxOf(ring);
  const f = fitFrame(box.w, box.h, { l: 70, r: 70, t: 40, b: 70 });
  const P = ([x, y]: [number, number]): [number, number] => [f.X(x), f.Y(box.h - y)];
  const pts = ring.map(q => P(q).join(",")).join(" ");
  return (
    <>
      <div className="caption"><Trans i18nKey="viz.floorCaption" components={{ b: <b /> }} /></div>
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={t("viz.floor")}>
        {layout ? (
          <>
            <polygon points={pts} fill={tiles.look.groutColor} />
            <PieceLayers layout={layout} frame={f} tiles={tiles} />
          </>
        ) : (
          <>
            <polygon points={pts} fill="#F4F6F6" />
            <text x={VIEW_W / 2} y={VIEW_H - 24} textAnchor="middle" fontSize={15} fill={PENCIL} fontFamily={FONT}>
              {t("viz.cannotLay")}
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
