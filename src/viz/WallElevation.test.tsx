import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { newOpening } from "../engine/openings";
import { computeLayout } from "../engine/results";
import type { Opening, Project } from "../engine/types";
import { WallElevation } from "./WallElevation";

function project(tiled: boolean, tileHeight: number, openings: Opening[]): Project {
  const p = defaultProject();
  p.shape = { kind: "rect", dims: { A: 300, B: 260 }, rotation: 0, roomHeight: 260 };
  p.walls = Object.fromEntries(["A", "B", "C", "D"].map(id =>
    [id, { tiled: id === "A" ? tiled : true, tileHeight, customHeight: false, openings: id === "A" ? openings : [] }]));
  return p;
}
const zone = (over: Partial<Opening>): Opening => ({ ...newOpening("zone", "D"), ...over });

function render(p: Project): string {
  const layout = computeLayout(p);
  const wall = layout.report.walls.find(w => w.id === "A")!;
  return renderToStaticMarkup(
    <WallElevation wall={wall} layout={layout.walls.A} roomHeight={p.shape.roomHeight} tiles={p.wallTiles} wallColor={p.wallColor} />);
}

describe("WallElevation zones", () => {
  it("untiled wall with a tiled zone draws tiles, no 'no tiles' note, no tileHeight line", () => {
    const html = render(project(false, 120, [zone({ width: 100, height: 200 })]));
    expect(html).not.toContain("Na tej ścianie nie kładziesz płytek");
    expect(html).not.toContain("płytki do");
    expect(html).toContain("<path");
  });
  it("untiled wall without zones keeps the note", () => {
    expect(render(project(false, 120, []))).toContain("Na tej ścianie nie kładziesz płytek");
  });
  it("untiled zone draws a grey opening labelled 'strefa'", () => {
    const html = render(project(true, 120, [zone({ tiled: false, width: 100, height: 200 })]));
    expect(html).toContain("strefa 100 × 200");
    expect(html).toContain("płytki do 120 cm");
  });
});
