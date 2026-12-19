import { useId } from "react";
import { tileDims } from "../engine/layout";
import type { SurfaceLayout } from "../engine/results";
import type { TileSettings } from "../engine/types";
import { basisInverse, patternTransform, photoMatrix, photoPattern, type Affine } from "./photo";
import { CUT, NARROW, mergePieces, polyPath, type Frame } from "./svg";

const mat = (m: Affine) => `matrix(${m.map(v => Math.round(v * 1e6) / 1e6).join(" ")})`;

/**
 * `<pattern>` repeating the tile photo over the tile grid (one cell, period tile + joint, turned with karo/jodełka),
 * so the merged whole/cut paths can use it as a fill. Tile turns (`tileFlip`) are not drawn here: that would need
 * one node per piece. Cut pieces get a light tint of the cut colour over the photo. The joint stays unpainted.
 */
function PhotoFill({ id, layout, tiles, frame, photo }: { id: string; layout: SurfaceLayout; tiles: TileSettings; frame: Frame; photo: string }) {
  const pat = photoPattern(layout.tiles, tileDims(tiles), tiles.pattern);
  if (!pat) return null;
  const screen: Affine = [frame.sc, 0, 0, -frame.sc, frame.X(0), frame.Y(0)];
  const inv = basisInverse(pat);
  const cell = (cut: boolean) => (
    <pattern id={`${id}-${cut ? "cut" : "whole"}`} patternUnits="userSpaceOnUse" x={0} y={0} width={pat.cell[0]} height={pat.cell[1]}
      patternTransform={mat(patternTransform(pat, screen))}>
      <g transform={mat(inv)}>
        {pat.wrap.flatMap(([i, j]) => pat.items.map((it, k) => (
          <use key={`${i},${j},${k}`} href={`#${id}-img`}
            transform={`translate(${it.x + i * pat.t1[0] + j * pat.t2[0]} ${it.y + i * pat.t1[1] + j * pat.t2[1]}) ${mat(photoMatrix(it))}`} />
        )))}
      </g>
      {cut && <rect width={pat.cell[0]} height={pat.cell[1]} fill={CUT} fillOpacity={0.45} />}
    </pattern>
  );
  return (
    <defs>
      <image id={`${id}-img`} href={photo} width={1} height={1} preserveAspectRatio="none" />
      {cell(false)}{cell(true)}
    </defs>
  );
}

/** Tile pieces of a surface as two merged paths (whole, cut) plus individual outlines for narrow strips. */
export function PieceLayers({ layout, frame, tiles }: { layout: SurfaceLayout; frame: Frame; tiles: TileSettings }) {
  const id = useId().replace(/:/g, "");
  const m = mergePieces(frame, layout.pieces);
  const photo = tiles.look.photo;
  const wholeFill = photo ? `url(#${id}-whole)` : tiles.look.tileColor;
  const cutFill = photo ? `url(#${id}-cut)` : CUT;
  return (
    <>
      {photo && <PhotoFill id={id} layout={layout} tiles={tiles} frame={frame} photo={photo} />}
      <path data-pieces={m.whole.count} data-kind="whole" d={m.whole.d} fillRule="evenodd" fill={wholeFill} />
      <path data-pieces={m.cut.count} data-kind="cut" d={m.cut.d} fillRule="evenodd" fill={cutFill} />
      <g fill="none" stroke={NARROW} strokeWidth={2}>
        {layout.narrow.map((p, i) => <path key={i} data-narrow d={polyPath(frame, p.poly)} fillRule="evenodd" />)}
      </g>
    </>
  );
}
