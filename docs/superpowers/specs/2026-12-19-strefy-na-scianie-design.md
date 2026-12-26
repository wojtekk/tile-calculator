# Zones on a wall (with or without tiles) — short design

Extension of: [tile calculator](2026-12-19-kalkulator-plytek-design.md).

## Why

Sometimes the tiles should lie only on a part of a wall (a shower: a strip up to the ceiling on a wall
tiled to 120 cm), or some part should stay without tiles (a mirror, a niche for a cabinet).
Today the tiles lie only from the floor to `tileHeight` along the whole length of the wall, so such
a wall cannot be counted exactly.

## Goals / non-goals

- Goal: a new kind of rectangle on a wall, a **zone**, defined like a door and a window
  (width, height, from the wall, from the floor, depth), with a "with tiles / without" switch.
- Goal: a correct number of m² and tiles, the wall elevation and the 3D view.
- Non-goal: non-rectangular zones, zones on the floor, built-in structures protruding outside the wall.
- Anti-goal: changing the result for projects without zones (they must be counted exactly as today).

## Approaches

- **A. A zone as a third `Opening` type (chosen)**: a shared card, reducer, schema and
  validation; little new code; `Opening` carries a few fields ignored by some of the types.
- B. A separate `zones` list: a cleaner model, but it duplicates the openings code.

The user's choice: A. The depth of a zone with tiles = a **recess** (a niche set into the wall).

## Model

`Opening.type` = `"door" | "window" | "zone"`. A new field `tiled: boolean` (only for `zone`;
a new zone defaults to `tiled: true`). The fields `width`, `height`, `fromWall`, `offset`, `sill`,
`revealDepth`, `tiledReveal` unchanged; `sill` is editable for a zone (as for a window).
`revealDepth` defaults to 0. A new factory `newOpening("zone", left)`: 90 × 200, `sill` 0, `tiled` true.

## Counting rules (engine)

1. The wall region = (the rectangle `0..length × 0..tileHeight`, **if the wall has tiles**) ∪ (zones
   with tiles) − (doors, windows, zones without tiles). The union and difference go through `polygon-clipping`
   (`wallRegion` in `regions.ts`). Zones are clipped to the wall and the room height.
2. A wall with "Tile this wall" switched off, but with a zone with tiles, is counted **from the zones only**.
   Without such zones it is still 0 m² (`surfaceReport` no longer exits early).
3. The back wall of the recess has the same tile grid as the wall and counts as part of the region.
4. A depth > 0 gives reveal strips (sides, top, bottom) through the existing `revealTiles`:
   for a zone with tiles always (the "Tiles on the reveal" switch is unavailable); for a zone without
   tiles and a window as today (`tiledReveal`). The "bottom" strip of a zone counts like a window sill.
5. With `revealDepth` = 0 there are no strips.
6. The list (`listRows`): rows "+ zone" (m² added) and "− zone" (m² subtracted) and
   "+ reveals (zone)".
7. The old code assumes `type: "door" | "window"` in `OpeningCut` and `listRows`; after the change it handles the third
   type.

## Validation (`validate.ts`)

- "The opening extends beyond the wall" applies to zones too.
- Overlap is an error only between elements that **cut** (doors, windows,
  zones without tiles). A zone with tiles may overlap anything; a door in a zone cuts it out.
- The wall's `tileHeight` is still ≤ the room height; a zone has its own upper limit ≤ the room height.

## State and import

`schema.ts` (`validOpening`) accepts `type: "zone"` and `tiled` (boolean, required for `zone`).
No migration of old saves: old data has no zones and passes unchanged.

## Interface

- A "+ Zone" button next to "+ Door" and "+ Window" (`WallsStep`).
- The zone card (`OpeningCard`): heading "Zone", a "Tiles in the zone" switch (on by
  default), the same fields as a window, plus the hint "Top edge: X cm".
- The wall elevation (`WallElevation`): a zone with tiles = its tiles are visible also above `tileHeight`
  (no special background); a zone without tiles = an opening with a grey fill and the label "zone".
  A wall without tiles still has its background, and zones with tiles are drawn on it.
- 3D (`scene/build.ts`): a zone without tiles is an opening (like a window); a zone with tiles
  and depth > 0 is a recess with a back wall set back by `revealDepth` and tiles on the sides,
  top and bottom; a zone with tiles and depth 0 simply adds tiles to the wall plane.

## To be decided by the builder

- The exact colours and labels of the zone in the elevation (according to the calculator mock-up).
- Whether the recess in 3D also gets the photo texture (stays like the reveals: no texture).

## Risks

- `surfaceReport` has an early exit for `!ws.tiled`, which has to be replaced by rule 2.
- The wall region is used in several places (tile counting, SVG, 3D); all of them
  must get the same region from one function.
