# Results summary in the tile colour: design (short)

## Goal and reason
The lower results area ("Walls", "Floor") has fixed colours (cobalt, graphite), so it is not clear which tiles it refers to. The square 140 px tile is also too big: on a narrow screen it cuts off text. The tile should take the colour of that surface's tiles and use less space.

## Goals
- The summary header background = `look.tileColor` of the tiles of that surface (walls: `wallTiles.look`, floor: `floorTiles.look`).
- Text on it is white or black, depending on which gives the higher WCAG contrast with the background colour. For mid greys, where neither reaches 4.5:1, add a subtle text shadow.
- The layout does not cut off text on a narrow screen (down to 320 px): elements wrap, nothing has a fixed width.
- A lower area than today.

## Non-goals
- No tile photo in the background (text on a photo is hard to read). We use the colour only.
- No changes to the calculations or to the content of the numbers. Only the look and the layout change.

## Approaches (considered)
- A. A small coloured tile with the number, plus a list next to it. Keeps the "tile" character, takes the most space.
- **B. A coloured band with the name and the number, and wrapping chips with the items below it. Chosen by the user.** The colour is the biggest element, and wrapping solves the cut-off text.
- C. A single table. The densest, but the colour is almost invisible.

## Design of variant B
- Two cards side by side (`.results`, 1 column below the existing breakpoint), each with:
  - **Band** in the tile colour: the name on the left ("Walls" / "Floor"), the piece count with `pcs` and the pack text (`packsText`) on the right. The band wraps when space runs out.
  - **Chips** below the band, wrapping (`flex-wrap`): To buy, Adhesive, Grout, Net area, From the layout, whole/cut, reveals (only when > 0), From the area, Method difference. Labels and values as in today's `facts` list.
  - Warnings (`warn`) and the error state (`—` plus messages) below the chips. The error state keeps the tile colour on the band.
- The tooltip "From the layout + N % for breakage" stays on the piece count.
- Contrast: a pure function `readableOn(hex): "#fff" | "#111"` (WCAG relative luminance), with a unit test; colours that are not `#rrggbb` (for example bad data from a saved file) give a safe default result, not an exception.
- The look of the tile (grout around it, a soft gloss) can be kept on the band if it does not add height. This is the implementer's decision.

## Constraints
- Save compatibility: no change to the project schema.
- Stack as before: React 19, TS strict, Vitest.
- No dependencies.

## My decisions (to check)
- Text colour: black or white chosen by the number, not by a fixed brightness threshold.
- Despite the earlier "placement" (the message was cut off), I assume you did not mean moving the area to another place on the screen. It stays below the scene.
- Chips instead of a two-column list: all items from today's list stay visible, with no "Details".

## Left to the implementer
- Exact spacing, font sizes, the breakpoint.
- Whether the band keeps the glaze effect.
- CSS class names.
