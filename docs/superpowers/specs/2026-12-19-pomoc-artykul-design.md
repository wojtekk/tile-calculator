# Help: an article on laying and counting tiles

## Why
In the results the user sees "Method difference" and the "Layout options" panel, but does not know where the numbers come from or what the rules do. A short help with drawings should explain this where the question arises.

## Goals
- One layer (a window) with a short article, in plain language, only about the most important rules.
- Drawings that show the rule on a small plan, without reading formulas.
- Entry from three places: the "?" icon in the header, next to "Layout options", and next to the results (beside "Method difference"). The last two open the article straight at the right part.

## Non-goals
- No editable content, no search, no multiple articles.
- No changes to the calculations or to the layout options themselves.
- No image files: the drawings are small SVG diagrams in code.

## Approaches (my decision, because you only chose the place of the icons)
1. **A modal window in the style of the existing one (`.modal`), content as React components (recommended).** Fits the app, the drawings are sharp, text and drawings stay together, easy to test.
2. The native `<dialog>` element. Less code for focus, but a different look and worse support in tests (jsdom).
3. A side panel. It covers the 3D preview and works badly on a narrow screen.

## Behaviour
- The "?" icon is a button labelled "Help: …". Clicking it opens the window and scrolls to the part: header → from the start, layout options → "Layout options", results → "Why the results differ".
- Closing: the "Close" button, the Esc key, a click on the backdrop. Focus returns to the icon it was opened from.
- The state is only "open / which part"; nothing goes into the project or into the save.

## Content (draft, ~1 screen per part)
**1. Two counting methods**
- By area: the net area plus the allowance, divided by the area of one tile with its joint, rounded up. *Drawing: an area divided into equal tiles.*
- By layout: the program lays the tiles out on the walls and the floor and counts every piece, including cut ones (a cut tile uses a whole one), plus the reveals and breakage. *Drawing: a layout with the cut pieces at the edge marked.*

**2. Why the results differ**
- Cut pieces at the edges, narrow strips, reveals, different allowances (an allowance in one method, breakage in the other).
- "To buy" is counted from the layout, because it knows the real cuts. The area result is a cross-check: a large difference means the layout has many cut pieces.

**3. Layout options** (Straight layout only; a higher option takes precedence)
- Start from the wall with the door: a whole tile starts at the threshold (floor). *Drawing: a room with a door and a first row of whole tiles.*
- Centre on the line of sight from the door: a pattern symmetrical about the entrance axis (floor). *Drawing: the axis from the door and symmetrical cut pieces on both sides.*
- Avoid narrow strips: shifts the start when an edge would give a strip narrower than ⅓ of a tile. *Drawing: before and after.*
- Vertical wall joints in line with the floor joints (walls). *Drawing: the wall joints continue the floor joints.*
- The "from the centre" / "from the left corner" start works when no option sets the start.

## Constraints and implementer decisions (mine)
- The texts of part 3 must match the option names from the panel (the same labels).
- The drawings have a fixed size relative to the window width and readable captions; no animation.
- The window scrolls when it is taller than the screen; on a narrow screen the drawings go below the text.

## Test scope
- The window renders all parts and the option labels match the panel.
- An icon with a part opens the right part; Esc and "Close" close it; focus returns.
- Three icons are present (header, panel, results).
