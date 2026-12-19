import type { SurfaceLayout } from "../engine/results";
import { CUT, NARROW, mergePieces, polyPath, type Frame } from "./svg";

/** Tile pieces of a surface as two merged paths (whole, cut) plus individual outlines for narrow strips. */
export function PieceLayers({ layout, frame, tileColor }: { layout: SurfaceLayout; frame: Frame; tileColor: string }) {
  const m = mergePieces(frame, layout.pieces);
  return (
    <>
      <path data-pieces={m.whole.count} data-kind="whole" d={m.whole.d} fillRule="evenodd" fill={tileColor} />
      <path data-pieces={m.cut.count} data-kind="cut" d={m.cut.d} fillRule="evenodd" fill={CUT} />
      <g fill="none" stroke={NARROW} strokeWidth={2}>
        {layout.narrow.map((p, i) => <path key={i} data-narrow d={polyPath(frame, p.poly)} fillRule="evenodd" />)}
      </g>
    </>
  );
}
