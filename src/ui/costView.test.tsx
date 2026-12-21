import i18n from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { computeLayout, computeResults } from "../engine/results";
import type { Project } from "../engine/types";
import { CostView } from "./CostView";
import { ListView } from "./ListView";
import { surfaceReport } from "../engine/areas";

function html(p: Project) {
  return renderToStaticMarkup(<CostView project={p} results={computeResults(p, computeLayout(p))} />);
}
const priced = (): Project => {
  const p = defaultProject();
  return { ...p, wallTiles: { ...p.wallTiles, pricePerM2: 120, chem: { ...p.wallTiles.chem, bagKg: 25, bagPrice: 70 } } };
};

describe("CostView", () => {
  it("renders Polish quantities, headings and unit prices", () => {
    const h = html(priced());
    expect(h).toContain("Kosztorys");
    expect(h).toContain("Pozycja");
    expect(h).toMatch(/\d+ worków? po 25 kg|\d+ worki po 25 kg/);
    expect(h).toMatch(/120[^<]*zł\/m²/);
    expect(h).toMatch(/70[^<]*zł\/worek/);
  });

  it("renders English quantities, headings and unit prices", async () => {
    await i18n.changeLanguage("en");
    const h = html(priced());
    expect(h).toContain("Cost estimate");
    expect(h).toContain("Adhesive");
    expect(h).toMatch(/\d+ bags? of 25 kg/);
    expect(h).toMatch(/120[^<]*\/m²/);
    expect(h).not.toContain("Kosztorys");
    expect(h).not.toContain("worek");
  });

  it("renders the grout row with its pack unit, not a raw key", async () => {
    const p = priced();
    const withGrout = { ...p, wallTiles: { ...p.wallTiles, chem: { ...p.wallTiles.chem, packKg: 2, packPrice: 35 } } };
    expect(html(withGrout)).toMatch(/\d+ opakowa(nie|nia|ń) po 2 kg/);
    expect(html(withGrout)).not.toContain("units.");
    await i18n.changeLanguage("en");
    expect(html(withGrout)).toMatch(/\d+ packs? of 2 kg/);
    expect(html(withGrout)).not.toContain("units.");
  });

  it("marks only the last list row as the grand total", () => {
    const h = renderToStaticMarkup(<ListView report={surfaceReport(defaultProject())} />);
    expect(h.match(/class="total"/g)).toHaveLength(1);
    expect(h.lastIndexOf('class="total"')).toBeGreaterThan(h.lastIndexOf('class="sum"'));
  });
});
