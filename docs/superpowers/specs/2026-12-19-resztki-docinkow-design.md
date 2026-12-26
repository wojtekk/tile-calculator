# Offcuts of cut pieces in the "From the layout" method — design

## Why

Today the "From the layout" method counts every cut piece as a separate whole tile. A tiler works differently: if the offcut left after a cut is larger than the next cut piece (with an allowance for the cut), they lay it somewhere else. As a result "To buy" is overstated, most of all in small rooms, where many tiles go only into narrow strips at the walls. We want to count the way it is done in practice and describe it in the help.

## Goals

- In the "Straight" layout, cut pieces can come from the offcuts of other tiles of the same surface.
- A new field "Cutting allowance" in the tile settings (cm, default 1). Each surface has its own.
- The result shows how many cut pieces came from offcuts.
- The help describes the new rule in plain language, with a drawing.

## Out of scope

- Herringbone and diamond: every cut piece still uses one tile. The help says this plainly.
- Matching real shapes (triangles, polygons).
- Combining offcuts from the walls with the strips on the reveals. We count reveals as today, because they already share tiles between themselves as strips.
- Drawing in the 3D view or on the wall elevation which cut piece comes from which tile.
- The "From the area" method: unchanged.

## What we do not want

- A result lower than in practice. If something is uncertain, we count conservatively (more tiles, not fewer).
- Combining offcuts between the floor and the walls: they are different tiles.

## Chosen approach

Considered:

- **A. "Straight" only, cut pieces as rectangles (chosen).** The most common case and the simplest explanation.
- **B. All layouts, in the tile's own coordinate system.** More code, and in diamond and herringbone it gains almost nothing, because the rectangle enclosing half a tile is a whole tile.
- **C. Real shapes.** Rejected: hard, unverifiable and hard to describe.

## Counting rule (A)

It applies to one surface: all walls together, or the floor. Only when the pattern is "Straight".

1. Whole tiles are counted as today.
2. Each cut piece is replaced by the rectangle that encloses it (the `bbox` of the piece). Cut pieces at slants are therefore counted conservatively.
3. Cut pieces are sorted from the largest area to the smallest.
4. Each cut piece is placed in the first free offcut it fits in (width ≤ offcut width and height ≤ offcut height). When none fits, we open a new tile (offcut = a whole tile in the direction set by the "vertical/horizontal" setting).
5. Offcuts are not rotated by 90°, so as not to change the direction of the tile. A 180° rotation changes nothing in a rectangle, so it is allowed without extra logic.
6. After a cut piece is placed, the offcut is split by a cut across the whole tile (a "guillotine" cut) into two rectangles: a strip beside the cut piece and a strip above it. Each cut takes the cutting allowance. When the cut piece has the full width or height of the offcut, there is no cut and no loss in that direction. Rectangles with a width or height ≤ 0 are dropped.
7. Direction of the first cut: so that the larger of the two new rectangles is as large as possible (a useful offcut stays, not two narrow strips).
8. The number of tiles for cut pieces = the number of opened tiles. "From the layout" = whole tiles + tiles for cut pieces + tiles for reveals. The allowance for breakage is counted from this sum as today.

The number of cut pieces (`cut`) stays unchanged. The new result field `fromOffcuts` = cut pieces − tiles for cut pieces.

## The "Cutting allowance" field

- `TileSettings.cutMargin: number`, in cm, default 1, ≥ 0. Validation like "For breakage" (a finite, non-negative number).
- Old saved projects and files without this field: we assume 1, instead of rejecting the project.
- In the tile form next to the allowance fields, labelled "Cutting allowance (from layout)" with the unit cm. We show it only for the "Straight" pattern, because it only works there (a design decision).

## Result

- A new grey chip "From offcuts" with the number of cut pieces that came from offcuts. Shown only when this number is greater than 0 (a design decision).
- "Whole / cut" unchanged.

## Help

- The description of "From the layout": instead of "Every cut piece uses a whole tile", a sentence such as: "A cut piece is cut from a tile. If the leftover is larger than another cut piece plus the cutting allowance, we use it there. Straight layout only".
- A small drawing: one tile divided into a strip at the left wall and a strip at the right wall, with the kerf marked.
- The "Why the results differ" list stays, with a small wording fix if it stops fitting.

## For the implementer

- Where to put the packing (a separate module in `src/engine`, for example `offcuts.ts`) and what to name the function.
- Tolerance when comparing dimensions (pieces from polygon clipping can differ by 1e-7).
- The exact wording of the texts in the help and of the hint under the field.
