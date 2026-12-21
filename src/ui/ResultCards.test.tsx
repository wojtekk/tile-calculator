import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { computeLayout, computeResults, type Results } from "../engine/results";
import type { Project } from "../engine/types";
import { ResultCards } from "./ResultCards";

function setup(edit?: (p: Project) => Project) {
  let p = defaultProject();
  p = { ...p,
    wallTiles: { ...p.wallTiles, look: { ...p.wallTiles.look, tileColor: "#E9E1D3" } },
    floorTiles: { ...p.floorTiles, look: { ...p.floorTiles.look, tileColor: "#3B4750" } } };
  if (edit) p = edit(p);
  return { p, results: computeResults(p, computeLayout(p)) };
}
const html = (p: Project, results: Results) => renderToStaticMarkup(<ResultCards project={p} results={results} />);

describe("ResultCards: pasek w kolorze płytek", () => {
  it("pasek ścian i podłogi ma kolor płytek i czytelny tekst", () => {
    const { p, results } = setup();
    const h = html(p, results);
    expect(h).toContain("background:#E9E1D3;color:#111");
    expect(h).toContain("background:#3B4750;color:#fff");
  });

  it("ma plakietki z etykietami i nie ma starego kafla .big", () => {
    const { p, results } = setup();
    const h = html(p, results);
    for (const l of ["Do kupienia", "Powierzchnia netto", "Z ułożenia", "Całe / docinane", "Różnica metod"]) expect(h).toContain(l);
    expect(h).not.toContain("całe / docinane");
    expect(h).not.toMatch(/class="big/);
  });

  it("procenty z przecinkiem dziesiętnym w podpowiedziach", () => {
    const { p, results } = setup(q => ({ ...q, wallTiles: { ...q.wallTiles, wastePct: 7.5, breakagePct: 2.5 } }));
    const h = html(p, results);
    expect(h).toContain("Z powierzchni (+7,5 %)");
    expect(h).toContain("+ 2,5 % na stłuczki");
  });

  it("bez chemii nie ma plakietek Klej i Fuga", () => {
    const { p, results } = setup(q => ({ ...q,
      wallTiles: { ...q.wallTiles, chem: { ...q.wallTiles.chem, on: false } },
      floorTiles: { ...q.floorTiles, chem: { ...q.floorTiles.chem, on: false } } }));
    const h = html(p, results);
    expect(h).not.toContain("Klej");
    expect(h).not.toContain("Fuga");
  });

  it("stan błędu zachowuje kolorowy pasek i komunikat", () => {
    const { p, results } = setup();
    const broken: Results = { ...results, walls: { ok: false, issues: [{ msg: { key: "errors.openingOutside" } }] } as never };
    const h = html(p, broken);
    expect(h).toContain("background:#E9E1D3");
    expect(h).toContain("Otwór wychodzi poza ścianę.");
  });

  it("bez płytek na ościeżu nie ma plakietki ościeża", () => {
    const { p, results } = setup();
    const zero: Results = { ...results,
      walls: results.walls.ok ? { ...results.walls, revealTiles: 0 } : results.walls,
      floor: results.floor.ok ? { ...results.floor, revealTiles: 0 } : results.floor };
    expect(html(p, zero)).not.toContain("Ościeża");
  });
});

describe("ResultCards: plakietka Z resztek", () => {
  const room = (cutMargin: number) => (q: Project): Project => ({ ...q,
    wallTiles: { ...q.wallTiles, cutMargin },
    floorTiles: { ...q.floorTiles, a: 60, b: 60, grout: 0, start: "corner", pattern: "straight", cutMargin } });
  it("jest, gdy docinki pochodzą z resztek", () => {
    const { p, results } = setup(room(1));
    if (!results.floor.ok) throw new Error("floor not ok");
    expect(results.floor.fromOffcuts).toBeGreaterThan(0);
    expect(html(p, results)).toContain("Z resztek");
  });
  it("nie ma jej, gdy każdy docinek to osobna płytka", () => {
    const { p, results } = setup(room(100));
    if (!results.floor.ok || !results.walls.ok) throw new Error("not ok");
    expect(results.floor.fromOffcuts + results.walls.fromOffcuts).toBe(0);
    expect(html(p, results)).not.toContain("Z resztek");
  });
});
