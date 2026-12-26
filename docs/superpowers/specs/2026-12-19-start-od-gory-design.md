# Starting the walls from the top — design

Date: 2026-12-19. Status: awaiting approval. Size: small change.

## Goal and reason

Today the tiles on the walls always start from the floor: the first row is whole and the cut piece ends up at the top. The user wants to be able to reverse this: whole tiles at the top, where they are more visible, and the cut piece at the bottom (by the floor, behind a skirting board, a bath, furniture). The option applies to the whole project (all walls at once), not to a single wall.

## Scope

In scope:
- a "Vertical start" field in the wall tile settings: "from the floor" (default) / "from the top",
- the engine: for walls in the "Straight" layout, the vertical start of the grid is counted from the top edge of the tiled area of the wall,
- the same grid in the 2D view, the 3D view and in the calculations (everything goes through `layoutPlan`),
- saving in the project, compatibility with old saves,
- an update of the help article "How we count tiles".

Out of scope:
- the floor (it has no "top"), the "Diamond" and "Herringbone" layouts (cut pieces appear there on every edge),
- a per-wall setting,
- the "no narrow strips" rule in the vertical direction (it is not there today either).

Anti-goal: changing the results of saved projects without the user knowing.

## Approaches

1. **A field in the wall tile settings (chosen).** One dropdown next to "Start". Simple, and matches "for the whole", because the wall tile settings are shared by all walls.
2. A rule in the "Layout options" list: the list has an order and priorities, and vertically on a wall nothing competes with this option, so the order would be only apparent.
3. A per-wall switch: directly against the request.

## Decisions

- Model: `TileSettings.startV?: "floor" | "top"`, optional (missing = `"floor"`), like `cutMargin`. Used only in `wallTiles`; validation in `schema.ts` accepts missing, `"floor"` and `"top"`.
- Engine (`planOrigins`, `rules.ts`): for `surface === "wall"` and `startV === "top"` the vertical origin is `y0 = box.maxY - h`, so the top edge of the top row lies on the top edge of the tiling area. For "from the floor" unchanged (`y0 = box.minY`). The "top" is the top edge of the tiles on that wall (that wall's tile height, also when overridden), not the ceiling.
- Interface (`TilesStep.tsx`): the "Vertical start" dropdown is visible only for walls; for a layout other than "Straight" it is inactive with the caption "Applies to the Straight pattern".
- Results: the number of tiles and cut pieces can change slightly around openings (different tiles end up as cut pieces); this is expected.
- Help: a sentence in the section about layout options; a drawing only if an existing diagram can be extended cheaply.

## For the implementer

- Tests: the engine (`y0` for "from the top", no change for "from the floor", no effect for the floor and for "Diamond"/"Herringbone"), schema (an old save without the field, a value outside the list rejected), UI (the field visible only for walls).
- A wall height not divisible by the tile: the cut piece has the same size at the top and at the bottom, only the place changes.
