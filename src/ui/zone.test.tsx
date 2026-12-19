import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { newOpening } from "../engine/openings";
import type { Project } from "../engine/types";
import { reducer } from "../state/reducer";
import { OpeningCard } from "./OpeningCard";
import { WallPicker } from "./WallPicker";
import { WallsStep } from "./WallsStep";

const noop = () => {};
const card = (o: ReturnType<typeof newOpening>) =>
  renderToStaticMarkup(<OpeningCard opening={o} neighbours={["A", "B"]} issues={[]} onChange={noop} onRemove={noop} />);

describe("strefa w interfejsie", () => {
  it("WallsStep ma krótkie przyciski Drzwi, Okno, Strefa", () => {
    const p = defaultProject();
    const html = renderToStaticMarkup(<WallsStep project={p} issues={[]} wallId="A" dispatch={noop} />);
    for (const label of ["Drzwi", "Okno", "Strefa"]) expect(html).toContain(`</svg>${label}</button>`);
    expect(html).not.toMatch(/Dodaj|\+ Strefa/);
  });

  it("karta strefy: nagłówek, przełącznik zaznaczony, Od podłogi, górna krawędź", () => {
    const html = card({ ...newOpening("zone", "A"), sill: 30, height: 120 });
    expect(html).toContain("Strefa");
    expect(html).toMatch(/<input type="checkbox"[^>]*checked=""[^>]*\/> Płytki w strefie/);
    expect(html).toContain("Od podłogi");
    expect(html).toContain("Górna krawędź: 150 cm");
  });

  it("strefa z płytkami: przełącznik ościeża nieaktywny nawet przy głębokości > 0", () => {
    const html = card({ ...newOpening("zone", "A"), revealDepth: 10 });
    expect(html).toMatch(/<input type="checkbox"[^>]*disabled=""[^>]*\/> Płytki na ościeżu/);
    expect(html).toMatch(/<input type="checkbox"[^>]*checked=""[^>]*\/> Płytki na ościeżu/);
  });

  it("strefa bez płytek z głębokością > 0: przełącznik ościeża aktywny", () => {
    const html = card({ ...newOpening("zone", "A"), tiled: false, revealDepth: 10 });
    expect(html).not.toMatch(/disabled=""[^>]*\/> Płytki na ościeżu/);
    expect(html).not.toMatch(/checked=""[^>]*\/> Płytki w strefie/);
  });

  it("okno zachowuje starą podpowiedź", () => {
    expect(card(newOpening("window", "A"))).toContain("Górna krawędź okna:");
  });

  it("reducer: addOpening zone", () => {
    const next = reducer(defaultProject(), { type: "addOpening", wallId: "A", openingType: "zone" });
    expect(next.walls.A!.openings.at(-1)!.type).toBe("zone");
  });

  const withWallA = (p: Project, patch: Partial<Project["walls"][string]>): Project =>
    ({ ...p, walls: { ...p.walls, A: { ...p.walls.A!, ...patch } } });
  const dashed = (project: Project) => {
    const html = renderToStaticMarkup(<WallPicker project={project} selected="B" onSelect={noop} />);
    const g = html.split("<g").find(s => s.includes('aria-label="Ściana A"'))!;
    return g.includes('stroke-dasharray="4 3"');
  };
  it("WallPicker: ściana bez płytek kreskowana, ze strefą z płytkami ciągła", () => {
    const p = defaultProject();
    expect(dashed(withWallA(p, { tiled: false }))).toBe(true);
    expect(dashed(withWallA(p, { tiled: false, openings: [newOpening("zone", "A")] }))).toBe(false);
    expect(dashed(withWallA(p, { tiled: false, openings: [{ ...newOpening("zone", "A"), tiled: false }] }))).toBe(true);
  });
});
