# Tile calculator with visualisation — design

Date: 2026-12-19
Status: awaiting approval

## 1. Goal and motivation

A local browser tool for working out how many tiles to buy for renovating a single room (typically a bathroom or kitchen), **separately for the walls and separately for the floor**. Before going to the shop, the user wants to know how many m² and how many pieces (and packs) to order.

- **Main goal:** the correct number of tiles — m² and pieces — for the walls and the floor.
- **Secondary goal:** a 3D visualisation of the room, plus a front view of each wall and a floor plan, with the tile layout drawn in; optionally with a texture from a photo of the tile.

## 2. Goals, non-goals, anti-goals

**Goals**
- Room shape: rectangle, L, T.
- For each wall: whether we tile it, the tile height, and openings (door/window) with their size, position, installation height and reveal depth.
- Layout: straight, diamond, herringbone — separately for the walls and the floor.
- Tile size, grout width, allowance — separately for the walls and the floor.
- Two counting methods: from the layout (main result) and from the area (for comparison).
- 3D visualisation plus wall and floor views; tile photo as a texture, grout colour, colour of an untiled wall.
- Works locally, with no internet and no accounts; data is saved in the browser, JSON export/import.

**Non-goals (deliberately out of scope)**
- More than one tile on the walls (decorative strips, a different tile on one wall). One wall tile plus one floor tile.
- Layouts other than the three listed (running bond/brick, French herringbone, chevron, mixed patterns).
- Trim, skirting, profiles — quantities and prices.
- Slopes, uneven or non-perpendicular walls, arches.
- Obstacles on the floor (bathtub, shower tray, built-in furniture) and walls covered by furniture.
- Tiles on the ceiling.
- Optimising the reuse of offcuts.
- A mobile version (we assume a computer screen).

**Anti-goals (failure, even if it "works")**
- An understated number of tiles — better a few too many than too few (a different batch means a different shade).
- A result silently calculated from wrong data (opening outside the wall, overlapping openings) — a warning must be visible.
- Needing a server, an account or an internet connection.

## 3. Constraints

- Local, in a browser on a computer; the interface is in Polish.
- Units: room, opening and tile dimensions in **cm** (to 0.1 cm), grout in **mm**; results in m² with two decimal places.
- Data (including tile photos) in `localStorage` — photos must be downsized to fit the limit (~5 MB).

## 4. Approaches considered

| Approach | Pros | Cons |
|---|---|---|
| A single HTML file, no installation | Opens with a double-click | No tests; the cutting logic (diamond, herringbone, openings) is hard to verify; hard to develop |
| **Vite + TypeScript + React + Three.js** (chosen) | The calculation engine is a pure module with tests; React handles dynamic lists (walls, openings) well; builds to a static `dist/` | Needs Node.js to build |
| Desktop app (Tauri/Electron) | A native window | A lot of setup, no benefit for a local calculator |

**Choice:** Vite + TypeScript + React + Three.js. Reason: the most important thing is the correct number of tiles, and the calculation engine's tests guarantee that. Accepted by the user.

## 5. Room model

### 5.1 Shape and dimensions
The user picks a shape and enters its dimensions next to a schematic drawing with the dimensions marked by letters. The program works out the floor outline and the list of walls itself — so the walls and the floor always fit together (the outline always "closes"). *(My decision — entering each wall separately would allow an outline that does not close.)*

**One naming scheme:** walls are named with the letters `A`, `B`, `C`, … going clockwise from the top left corner of the shape at 0°. A dimension field carries the letter of the wall whose length it sets; the program calculates the lengths of the other walls. On the diagram all walls have letters: entered ones in bold cobalt, calculated ones in grey. *(User decision: the same letters everywhere, instead of separate dimension letters and wall numbers Ś1, Ś2, …)*

- **Rectangle** (4 walls `A`–`D`): we enter `A` width and `B` depth; `C = A`, `D = B`.
- **L** (6 walls `A`–`F`, notch in the bottom right corner at 0°): we enter `A` width, `F` depth, `C` notch width, `D` notch depth (`C < A`, `D < F`); calculated `B = F − D`, `E = A − C`.
- **T** (8 walls `A`–`H`, stem pointing down): we enter `A` beam width, `B` beam depth, `E` stem width, `D` stem length, `G` stem offset from the left (centred by default); calculated `H = B`, `F = D`, `C = A − G − E`.
- **Room height** (no letter, so it is not confused with wall `H` in the T) — shared; needed for 3D and as the upper limit of the tile height.
- **Tiles up to height (default)** — a shared default tile height for the walls (cm, from the floor, at most the room height). Walls follow it until the user enters a different value on a wall. Under the field is the same hint, "No vertical cutting", as on a wall (5.2). *(User decision: default height plus an override per wall.)*

- **Rotation:** a small ⟳ icon in the corner of the diagram rotates the shape by 90° clockwise (0°/90°/180°/270°), for every shape, including the rectangle. Rotation replaces the choice of the notch corner; it helps the user see the plan the way their flat looks. Wall letters rotate together with the shape. A mirrored L is a rotation with width and depth swapped, so a separate mirror button is not needed *(my decision)*.

Next to a wall's name in the form its length is shown ("Wall E · 320 cm"). **Rotation does not change names:** a wall keeps its letter, settings and openings, only its place on the drawing changes *(my decision — otherwise rotation would "move" a door to a different wall)*. Changing the shape (e.g. L → T) resets the list of walls.

Validation: all dimensions > 0, notch/stem smaller than the outline; on an error the field is marked and the result is not calculated.

**Default project** (the user's values, loaded on first launch): L shape, `A` 178, `F` 283, `C` 30, `D` 127 (calculated `B` 156, `E` 148), room height 269, default tiles-up-to height 232 (all walls follow the default). Door 71 × 206 on wall `E`, 0 cm from wall `F`, reveal 0. Window 83 × 71, reveal 18, on wall `A`, 58 cm from wall `F`, top edge at 232 (161 from the floor).
*Open:* the user also measured `B` 152 and `E` 151, but these measurements do not close the outline (`C + E` = 181 ≠ `A` 178, `B + D` = 279 ≠ `F` 283). With 4 entered dimensions the program calculates `B` 156 and `E` 148.

### 5.2 Wall
- `we tile it` (yes/no, default yes),
- `tiles up to height` (cm, from the floor; default = "Tiles up to height (default)" from step 1, at most the room height) — this is the field's label. Entering a value other than the default overrides it for this wall: a "Restore the default (232 cm)" button appears by the field, and changing the default no longer affects this wall. A wall that follows the default has a "default" note by the field. Entering a value equal to the default again binds the wall back to the default,
- **hint under the field:** the program works out what is left for the top row at a row height of `tile height + grout`. When the top row is cut, it shows e.g. "The top row is a 29 cm strip. No vertical cutting: [180 cm] [241 cm]" — the buttons set the nearest height down and up made of whole rows only (the upward option only when it does not exceed the room height). When less than 1 cm is left — "Whole rows only (n)". The hint takes the tile orientation on the walls into account (skipped for herringbone and diamond) *(my decision)*,
- the list of openings.

### 5.3 Opening
- type: door / window,
- width, height (cm),
- distance from the adjacent wall: an `From wall [F▾]` field choosing one of the two adjacent walls (by default the left one, looking from the centre of the room). This is how the user measures at home ("window 58 cm from wall F"), so there is no need to convert to "from the left". The program converts this to a position from the left end of the wall: from the left neighbour `x = gap`, from the right `x = length − width − gap` *(decision from the user's default values)*,
- installation height from the floor (always 0 for a door); for a window there is a hint under the field, "Top edge of the window: … cm", because the user often knows the height of the top of the window, not of the sill,
- reveal depth (cm, default 0); in the form the field has the short label `Reveal` (the full name appears in a hover hint) so that it fits on one line with the other fields,
- `tiles on the reveal` (yes/no) — this is the label of the option; by default **yes for a window, no for a door** (a door reveal is usually covered by the door frame) *(my decision)*. When the depth = 0, the option is disabled.

The opening block has the type in its header ("Door", "Window") and a bin icon to remove it (described as "Remove opening" for screen readers). Under the list of openings are the buttons `Add door` and `Add window`, each with a coloured icon: a door with a handle, a window with glazing bars and a sill.

Validation: an opening must fit within the wall (horizontally and up to the room height), openings on one wall must not overlap. An error → a warning at the opening and on the result card; the wall result is not calculated until the error is fixed.

## 6. Tiles and layout

Separate settings for the **walls** and the **floor**:
- tile size `a × b` (cm, default 59.8 × 59.8 — user decision). The field takes the actual (working) size from the manufacturer's data sheet, not the nominal one: a rectified "60×60" tile is usually 59.7–59.8 cm, a non-rectified one can deviate more. Hint under the field: "Enter the size from the packaging or the technical data sheet". With a 2 mm grout the module is exactly 60 cm,
- grout `g` (mm, default 2 mm on the walls, 3 mm on the floor — *my decision, typical values*),
- layout: `straight` / `diamond` / `herringbone`,
- starting point: `from the centre` (default) / `from the left bottom corner`,
- layout rotation 0°/90° (for rectangular tiles in the straight layout and for the herringbone direction),
- allowance for the area method (by default according to the layout, editable),
- **price per m²** (PLN/m², default 120 — *my decision, an example value*; 0 or empty = no cost). Under the price is the hint "Cost is counted from whole packs, because that is how you buy tiles in a shop. The price breakdown is in the Cost estimate view". Walls and floor have separate prices (the Walls / Floor switch in step 3),
- breakage allowance for the layout method (default 5 %, editable),
- pieces per pack (optional) — the result then also gives the number of packs; the program also shows the m² per pack,
- adhesive and grout (the option "Count adhesive and grout", separately for the walls and the floor): tile thickness, adhesive consumption, size and price of an adhesive bag and of a grout pack — details in 7.6,
- look, separately for the walls and the floor, in step 3 under the same Walls / Floor switch as the prices *(user decision; the former separate "Look" step goes away)*: tile photo (optional); for the walls the tile colour (when there is no photo; default `#DDDDDD` — the average colour of the user's wall tile photo), the grout colour and the colour of an untiled wall (default white `#FFFFFF`); for the floor the tile colour (default `#BAB5B4` — the average colour of the user's floor tile photo) and its own grout colour. By default both grouts are `#CDD2D1` *(my decision)*. When the user picks a photo, the program can suggest the tile colour as the average colour of the centre of the photo *(my suggestion)*.

The colour of an untiled wall is one global setting.

**Starting point** *(my decision)*:
- Each surface (wall, floor) is laid independently — the joints are not continuous across corners.
- **Walls, "from the centre":** horizontally symmetric about the centre of the wall — the program checks two variants (the wall axis in the middle of a tile or in a joint) and picks the one that gives wider edge cuts; vertically the first row of whole tiles from the floor, the cut piece at the top under the tile height.
- **Floor, "from the centre":** symmetric in both directions about the centre of the bounding rectangle of the outline (for L and T too), with the same "tile centre / joint" variant choice in each direction.
- **"From the left bottom corner":** the first tile in the corner (for the floor — the corner of the bounding rectangle).
- For diamond and herringbone, "centre" means that the centre of the pattern (the apex of the rhombus / the contact point of a herringbone pair) lies at the centre point; there is no variant choice.

**Layouts:**
- **Straight** — a grid of tiles parallel to the edges.
- **Diamond** — the same grid rotated by 45°.
- **Herringbone** — classic herringbone from rectangular tiles (pairs of tiles at 90°, the pattern axis vertical on the walls, along the longer side on the floor; a 90° rotation changes the axis). Requires a rectangular tile; for a square tile the option is disabled with a hint.

## 7. Calculations

### 7.1 Areas to cover
- **Wall:** the rectangle `length × tile height` minus the parts of openings lying below the tile height.
- **Reveals** (when `tiles on the reveal`): strips whose width = the reveal depth, in the part below the tile height:
  - window: two side strips (height × depth), the sill/bottom (width × depth) if the bottom of the window < the tile height, the top (width × depth) if the top of the window ≤ the tile height;
  - door: two side strips + the top (if within reach of the tiles), no bottom.
- **Floor:** the outline of the shape (without obstacles). Thresholds in door openings (the thickness of the wall under the door) are not added *(my decision — there is usually a threshold strip there)*.

Net area = the sum of the above; reveals are added to the walls.

### 7.2 Layout method (main result)
1. For each surface (a wall with openings, the floor), tile polygons are generated according to the layout, grout and starting point, covering the bounding rectangle.
2. Each tile is clipped to the surface (a polygon with holes) — a polygon intersection operation.
3. Each non-empty piece (area > 1 cm²) counts as **one whole tile** (no reuse of offcuts — deliberately pessimistic). Pieces ≤ 1 cm² are ignored so that rounding errors do not add fictitious tiles.
4. **Reveals** *(my decision — a simplification, reveals are not drawn in the pattern layout; tiles on reveals are always straight)*. Notation: `L` the longer, `S` the shorter side of the tile, `d` the reveal depth, `g` grout.
   - Variant A (longer side along the strip, possible when `d ≤ S`): from one tile `kA = floor((S + g) / (d + g))` strips of length `L`.
   - Variant B (shorter side along the strip, possible when `d ≤ L`): from one tile `kB = floor((L + g) / (d + g))` strips of length `S`.
   - For a given variant: the number of strips per wall = the sum over all reveal strips of `ceil(strip length / (piece length + g))`; tiles for a wall's reveals = `ceil(number of strips / k)` — rounded once per wall (strips from one tile can go to different strips of the same wall).
   - The variant giving fewer tiles is chosen; when only one is possible — that one.
   - When `d > L` (a reveal deeper than the tile): each strip is counted as a small surface using the layout method (straight, from the corner).
5. The sum of pieces for the walls (all walls with `we tile it`) and separately for the floor.
6. Result = `ceil(sum × (1 + breakage allowance))`.

**Narrow strip warning** (straight layout only): if a strip narrower than 1/3 of the corresponding tile side appears at the edge of a surface or an opening, the view marks it and the result card shows a hint (e.g. change the starting point).

### 7.3 Area method (for comparison)
`pieces = ceil(net m² × (1 + layout allowance) / ((a + g) × (b + g)))`

Default allowances (based on manufacturers' and shops' guides, editable):

| Layout | Default allowance | Sources (range) |
|---|---|---|
| Straight | 10 % | 5–10 % (eplytki.pl, MFstore, Opoczno: 10 % up to 10 m²; TCNA via makecalcs.net: 10 %) |
| Diamond | 15 % | 15–20 % (Opoczno: 15 % up to 10 m²; calcsummit, tilecalculators.com: 15 %) |
| Herringbone | 20 % | 15–25 % (iglazura24: 20 % for small rooms; UseCalcPro: 20 %; NTCA: 20–25 %) |

In the app, the allowance field has a hint with the range and a note that in small rooms it is worth taking the upper limit.

### 7.4 Result card
Two cards, **Walls** and **Floor**:
- net m²,
- pieces from the layout (including: whole / cut), + breakage allowance → **main result** (highlighted),
- m² to buy = whole packs × pieces per pack × tile area (when pieces per pack are not given: main result × tile area),
- pieces from the area method,
- the difference between the methods (pieces and %),
- packs (when pieces per pack are given), with the correct plural forms (1 pack, 22 packs, 7 packs, 12 packs),
- adhesive: number of bags and kg, grout: number of packs and kg — when the option from 7.6 is on,
- warnings (validation errors, narrow strips).

The cards show no prices and no total bar underneath: costs are in the Cost estimate view (7.7) *(user decision)*. No note about the production batch *(user decision)*.

### 7.5 Surface list
A separate "List" view (next to 3D, Wall, Floor) — a table for checking where the metres come from:
- columns: **Surface**, **Size** (cm), **m²**;
- a row for each wall: `length × tile height` and the gross area; below it indented rows: `− door/window` (the size of the part of the opening below the tile height, negative area), `+ reveal` (the strips spelled out, e.g. `2 × 100 × 20 + 90 × 20`) and `net` when it differs from gross;
- walls without tiles — a grey "untiled" row;
- **Walls total**, **Floor** (the outline area, without thresholds), **Total** (walls + floor).
The values come from the same calculations as 7.1, so the sum of the walls = net m² on the Walls card.


### 7.6 Adhesive and grout
The option `Count adhesive and grout` in step 3 (on by default; when switched off, the fields and the rows on the cards disappear) *(user decision: the option; on by default — my decision)*. We calculate from the **net area** from 7.1 (the same as in the List view, including reveals), separately for the walls and the floor, with a 10 % allowance *(my decision)*:
- **adhesive** [kg] = net m² × consumption [kg/m²] × 1.1; bags = rounded up (kg / bag);
- **grout** [kg] = net m² × (A + B) / (A × B) × C × D × 1.6 × 1.1, where A, B are the tile sides, C the tile thickness, D the joint width (all in mm), and 1.6 kg/dm³ is the density of cement grout (a formula given by grout manufacturers); packs = rounded up.

Fields (separately for the walls and the floor): tile thickness (mm, default 7 — *user decision*), adhesive consumption (kg/m², default 5 on the walls and 6.5 on the floor), adhesive bag (kg, default 25), grout pack (kg, default 2), adhesive bag price (PLN, default 70) and grout pack price (PLN, default 35) — example prices, *my decision*. Under the fields is a hint that depends on the longer side of the tile: up to 20 cm a 6 mm trowel and 2.5–3 kg/m², up to 40 cm 8 mm and 3.5–4, up to 60 cm 10–12 mm and 5–6, above that 12 mm and 7–8; a large format on the floor laid with the combined method (adhesive on the substrate and on the tile) increases consumption by about 1.5 kg/m². The values are indicative: the user enters the consumption from the bag of the specific adhesive *(my decision)*.

### 7.7 Cost estimate
A separate "Cost estimate" view (next to 3D, Wall, Floor, List) — all price calculations are here; the result cards show only quantities *(user decision)*. A table with the columns Item, Quantity, Price, Value, separately for the walls and the floor:
- **tiles**: packs and m² to buy (from 7.4) × price per m² — the cost is counted from whole packs,
- **adhesive**: bags × bag price, **grout**: packs × pack price (rows only when the option from 7.6 is on),
- a "Walls total" / "Floor total" row and at the end "Total" for the whole room.

Prices are entered in step 3, separately for the walls and the floor. A price of 0 or an empty field = an item without a price (shown as "—" in the table, not included in the total). Amounts in zloty, without grosz. The table refreshes with every data change.

## 8. Visualisation (secondary goal)

### 8.1 Views (SVG)
- A view of each wall from the centre of the room: tiles with grout, openings, the tile height, the untiled part of the wall in the wall colour, dimensions. Cut pieces are marked with a different shade/hatching, narrow strips with a red outline.
- A floor plan from above with the tile layout and wall letters.
- The views use exactly the same polygons as the layout method — the drawing and the number of pieces always agree.

### 8.2 3D view (Three.js)
- A room without a ceiling; rotation by dragging the mouse around the vertical axis (the viewing angle from above is fixed, about 35°), zoom with the wheel.
- **Front walls as transparent outlines** (user decision): a wall is "in front" when it faces the camera **or** its centre lies closer to the camera than the centre of the room. The second condition catches the walls of the L/T notch that face the camera with their inside but hide the rest of the room. Such walls are drawn only as a dashed outline at full height (with the tile height line and the outline of the openings), without fill — the interior stays visible. The other walls are solid, with tiles.
- The selected wall (from the plan in step 2) has a cobalt outline — solid, or dashed when it is in front.
- Walls with openings, tiles up to the set height, the wall colour above; the floor with tiles.
- **Reveals visible in 3D:** an opening has the reveal depth — through the opening you can see the side reveals, the lintel and (in a window) the sill, and deeper in the glass or the door leaf. A reveal with `tiles on the reveal` shows a grid of tiles with joints: the rows and columns are an extension of the wall grid, so the joints on the reveal meet the joints on the wall, and in the depth of the reveal each tile is one cut strip as wide as the reveal depth. The sides are tiled only up to `tiles up to height`, and the lintel only when the top edge of the opening is at that height or lower. Without this option, and on a wall without tiles, the reveal has the wall colour. On walls drawn as outlines the reveal is shown only as the outline of the opening.
- Tiles are drawn from the same polygons as the views (instancing or merged geometry — the builder's decision, for performance with thousands of tiles).

### 8.3 Tile photo
- "Upload a tile photo" separately for the walls and the floor → cropping: the user marks the rectangle of one tile on the photo → the image is downsized to at most 1024 px on the longer side and saved as a data URL.
- The texture is applied to every tile and rotates with the tile (diamond, herringbone); a random 0°/180° rotation of consecutive tiles to reduce visible repetition.
- Without a photo — the tile colour. The grout is always in the chosen colour.

## 9. Data storage
- Automatic saving of the whole project in `localStorage` on every change.
- Export/import of a JSON file (with a schema version); photos inside as data URLs. The "Import" and "Export" buttons sit next to the name "Tile Planner" in the header of the left panel, pinned to the top: it stays visible while scrolling the form.
- "New project" with a confirmation.
- When the `localStorage` limit is exceeded — a message and a hint to export the JSON or reduce the photo.

## 10. Screen layout (sketch)

```
┌──────────────────────────────┬──────────────────────────────────┐
│ 1. Room                      │ 3D·Wall·Floor·List·Cost estimate │
│    shape: (•)□ ( )L ( )T     │                                  │
│    wall diagram A, B, C…     │        3D view / wall view       │
│    height 250 cm             │                                  │
│ 2. Walls: small plan, click  │                                  │
│    → E · tiles up to 210 cm  ├──────────────────────────────────┤
│    openings: + door + window │  WALLS             FLOOR         │
│ 3. Tiles: walls | floor      │  18.4 m² net       6.2 m² net    │
│  59.8×59.8, grout 2 mm, straight│  128 pcs (+5%)  42 pcs (+5%) │
│    allowance 10 %, prices,   │  area: 121 pcs     area: 40 pcs  │
│    adhesive; look: colours,  │  11 packs          4 packs       │
│    photo                     │                                  │
└──────────────────────────────┴──────────────────────────────────┘
```
In step 2, instead of a list of buttons there is a small plan of the room (in the current rotation): a click on an edge selects a wall, the selected one is in bold cobalt, walls without tiles are dashed grey. Above the wall form: the name and length of the selected wall.

Left column: the form; right: the visualisation on top, the result cards at the bottom (visible all the time). The values in the sketch are examples.

## 11. Technology (my decisions)
- Vite + TypeScript + React; Three.js for 3D (directly or via `@react-three/fiber` — the builder's decision); SVG for the views.
- Polygon clipping: a proven library (e.g. `clipper2-js` or `polygon-clipping`) — the builder's decision.
- Tests: Vitest for the calculation engine.
- Running: `npm install`, `npm run dev`; `npm run build` produces a static `dist/` to open locally (with relative paths).
- Structure: the calculation engine (geometry, layouts, counting) as a module with no dependency on React/Three; the UI and visualisation call it.

## 12. Verification
Engine tests on cases that can be calculated by hand, among others:
- a 300 × 240 wall, a 30 × 60 tile, grout 0, straight from the corner → exactly 40 whole tiles, 0 cut pieces;
- the same wall with a 2 mm grout → the number of whole and cut tiles matches the hand calculation;
- a door 80 × 200 on a wall → the correct subtraction of area and number of tiles;
- a window with a 15 cm reveal, partly above the tile height → the correct reveal strips;
- rectangle, L and T → the correct floor area and list of walls;
- diamond and herringbone on a rectangle → the sum of the piece areas = the surface area (± tolerance), the number of pieces ≥ that from the area method without allowance;
- the area method → matches the formula;
- validation: an opening outside the wall, overlapping openings.
- adhesive and grout: walls 19.89 m² net, adhesive 5 kg/m² → 109.4 kg (with a 10 % allowance), 5 bags of 25 kg = 350 PLN at 70 PLN/bag; grout for a 59.8 × 59.8 × 0.7 cm tile, 2 mm joint → 0.075 kg/m², 1.6 kg with the allowance, 1 pack of 2 kg;
- agreement with an external calculator: 24.78 m², a 60 × 60 × 0.8 cm tile, 2 mm joint → grout 2.1 kg (the same formula, no allowance); adhesive 3.5 kg/m² → 87 kg (no allowance); 4 pcs per pack 1.43 m², 73 pcs → 19 packs;

## 13. Left to the builder
- The exact construction of the herringbone and diamond geometry (as long as it matches the description and the tests).
- The choice of polygon library and of how tiles are rendered in 3D.
- The visual style of the interface (readable, nothing fancy).
- The details of photo cropping.
