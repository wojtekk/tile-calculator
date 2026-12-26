# Tile layout options — design

Date: 2026-12-19. Status: awaiting approval.

## Goal and reason

Today the starting point of the tile grid is a single "Start" field (from the centre / from the left corner). It does not
depend on the door or on what you see from the entrance. The user wants to apply good layout practice (start from the wall
with the entry door, avoid leaving narrow strips) and keep control over it: see a list of rules, switch them on and off,
and set their order.

Effect for the user: whole tiles at the threshold, cut pieces at the opposite wall, no strips narrower than ⅓ of a tile
where they can be avoided.

## Scope

In scope:
- a "Layout options" panel in the "Tiles" step, a separate list for the Floor and for the Walls,
- rules as checkboxes, with the order changed by the ▲▼ arrows,
- engine: a cascade of rules that decides the grid origin on each axis (the "Straight" pattern),
- an "Entry door" field on the door card,
- saving the settings in the project, compatibility with old saves,
- the same grid in the 2D view, in 3D and in the calculations (today `build.ts` computes the origin separately).

Out of scope:
- the "Diamond" and "Herringbone" patterns (the rules only work for "Straight"; in the panel they are inactive with a caption),
- drag-and-drop with the mouse,
- aligning joints across the threshold to the neighbouring room (the app does not know it; it stays as a text hint),
- narrower strips inside L and T notches (the "no narrow strips" rule only looks at the ends of the outline),
- shifting the grid manually by an arbitrary value.

Anti-goal: changing the results of existing saved projects without the user knowing.

## Approaches

1. **Priority cascade (chosen).** Enabled rules are applied from the top of the list. A rule "claims" an axis only when it
   actually changes it. The user decides the order. The result is predictable, and the UI can say what was applied.
2. Candidate scoring: flexible, but the result is hard to predict and explain, and a small edit can flip it.
3. Presets instead of checkboxes: simpler, but they do not allow choosing or ticking individual rules.

## Rules (version 1)

Shared model: for the "Straight" pattern the engine starts from a **baseline** (the existing "Start" field: for the floor
the centre or the corner on both axes, for walls the vertical is always from the floor, the horizontal follows "Start").
Then it walks the rule list from the top. Each enabled rule may set the origin on the axes that are not yet claimed. A
claimed axis is not changed any more.

| Id | Surface | Name in the panel | Default |
|----|---------|-------------------|---------|
| `doorWall` | floor | Start from the wall with the entry door | on |
| `noNarrow` | floor, walls | Avoid narrow strips (< ⅓ of a tile) | on |
| `viewAxis` | floor | Centre on the line of sight from the door | off |
| `wallsMatchFloor` | walls | Vertical wall joints in line with floor joints | off |

Default floor order: `doorWall`, `noNarrow`, `viewAxis`. Walls: `noNarrow`, `wallsMatchFloor`.

### `doorWall`
The wall of the entry door determines the axis perpendicular to it. The grid has a tile edge exactly on the line of that
wall: origin = the wall coordinate when the interior is on the side of increasing coordinates, and when it is on the
opposite side, origin = coordinate − tile size. The interior direction comes from `Segment.out`. It also works for the
inner walls of L and T (the line of that wall, not the outline). Without a door the rule changes nothing.

### `noNarrow`
For each unclaimed axis it checks the ends of the outline at the baseline origin. If any piece would be narrower than ⅓
of a tile (the same threshold as `narrowPieces` in `count.ts`), it picks, from the candidates (tile centre, joint
centre, corner), the first one that meets the threshold at both ends. When none does, it takes the one with the widest
narrowest piece. It claims the axis only when it changes the origin. For walls it only concerns the horizontal axis
(the vertical is always from the floor).

### `viewAxis`
The axis parallel to the door wall: the centre of a tile falls on the line through the centre of the entry door,
perpendicular to the wall. The position of the door along the wall comes from `offset` and `fromWall`. It does not
conflict with `doorWall`, because it claims a different axis. It claims that axis, so the rules below (e.g. `noNarrow`)
will not touch it.

### `wallsMatchFloor`
The wall joint closest to the baseline origin (centre or corner according to "Start") lands on a floor joint at that
wall (after the floor origin has been computed). Full alignment along the whole wall happens only when the pitch of the
wall tiles and the floor tiles is the same. With a different pitch only that one joint is aligned, and the panel says so
in a hint under the field. This is the riskiest rule in version 1; in the plan it has a separate task at the end so that
it can be cut.

### Hint (not a rule)
"Joints in line across the threshold" is text under the list: "If the hallway has the same tile, set the start so the
joints run across the threshold." It has no checkbox, because the app does not know the neighbouring room.

## Data model

In `Project`: `layoutRules: { floor: RuleState[]; wall: RuleState[] }`, where `RuleState = { id: RuleId; on: boolean }`.
The array order is the order of application. Also `entryDoorId: string | null` (the id of an opening of type `door`).

- `entryDoorId = null` means the first door: first by wall (A, B, …), then by order on the wall.
- When `entryDoorId` points at a removed opening, the engine treats it as `null`. Removing a door clears the field in the reducer.
- The "Entry door" field on the door card sets `entryDoorId` to that id. Unticking returns it to `null`.
- The project version stays 1. `parseProject` accepts a project without `layoutRules`.

Compatibility with old saves: **a save without `layoutRules` means all rules off**, so that saved projects do not change
their result. New projects (`defaultProject`) get the defaults from the table.

## Engine

- A new module `src/engine/layout/rules.ts`: a pure function `planOrigins(box, t, surface, ctx)` returns
  `{ x0, y0, applied: RuleId[] }`. `ctx` carries the rules, the entry door (the wall as a `Segment` and its centre along
  it) and the floor origin (for `wallsMatchFloor`).
- `layoutTiles` takes `ctx` and uses `planOrigins` for the "Straight" pattern. The other patterns are unchanged.
- `results.ts` builds `ctx` and stores `applied` in `SurfaceLayout`, so that the UI can show "Applied: …".
- `viz/scene/build.ts` (the line with `axisOrigin(0, seg.length, …)`) moves to the same plan, so that 3D agrees with the
  2D view and the counting.
- The floor is computed before the walls, because `wallsMatchFloor` needs its origin.

## Interface

In the "Tiles" step, under the "Start" field, a collapsible "Layout options" block for the selected surface:

```
Layout options                                   ▾
 ▲▼ [✔] Start from the wall with the entry door
 ▲▼ [✔] Avoid narrow strips (< ⅓ of a tile)
 ▲▼ [ ] Centre on the line of sight from the door
 Applied: from the door wall, no narrow strips
 Hint: if the hallway has the same tile, ...
```

- An arrow at the edge of the list is disabled (`disabled`), each has an `aria-label` ("Move up: …").
- The "Start" field stays as the baseline. Caption: "used when no rule applies".
- The "Applied" row shows only the rules that changed something. No door: "No door — the door rules are skipped."
- With the "Diamond" and "Herringbone" patterns the block is inactive with the caption "Applies to the Straight pattern".
- The door card gets an "Entry door" checkbox.

## Decisions I made (to be checked)

- ▲▼ arrows instead of dragging.
- Separate lists for the floor and the walls.
- Saves without `layoutRules` = everything off.
- "Joints across the threshold" as a hint, not a rule.
- On by default: `doorWall`, `noNarrow`. The rest off.
- Default entry door: the first one on the list.
- `wallsMatchFloor` in version 1, but as the last task of the plan (can be cut).

## What is left to the implementer

- The exact candidate algorithm in `noNarrow`, within the limits described above.
- The texts of hints and helper labels.
- Updating the tests that pin the tile count for `defaultProject`, if the new default rules change it.
  The area results (`wallsNet` 198929, floor 46564) must not change.
