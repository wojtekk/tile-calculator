import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { heightHint } from "../engine/heightHint";
import { HeightSuggest } from "./HeightSuggest";

describe("HeightSuggest row wording", () => {
  const base = defaultProject().wallTiles;
  const html = (startV?: "floor" | "top") =>
    renderToStaticMarkup(<HeightSuggest tileHeight={125} roomHeight={260} tiles={{ ...base, startV }} onPick={() => {}} />);

  it("precondition: 125 cm of this tile ends in a cut row", () => {
    expect(heightHint(125, 260, base)?.kind).toBe("cut");
  });
  it("from the floor the cut row is the top one", () => {
    expect(html("floor")).toContain("Górny rząd to pas");
    expect(html()).toContain("Górny rząd to pas");
  });
  it("from the top the cut row is the bottom one", () => {
    const out = html("top");
    expect(out).toContain("Dolny rząd to pas");
    expect(out).not.toContain("Górny rząd");
  });
});
