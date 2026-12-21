// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import i18n from "i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HelpArticle } from "./HelpArticle";
import { AreaDiagram, DoorWallDiagram, NoNarrowDiagram, OffcutDiagram, ViewAxisDiagram, WallsMatchFloorDiagram, LayoutDiagram } from "./diagrams";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const show = (node: ReactNode) => act(() => { root.render(node); });
const toEn = () => act(async () => { await i18n.changeLanguage("en"); });

function userText(): string {
  const attrs = [...host.querySelectorAll("[title],[aria-label],[alt]")]
    .flatMap(e => ["title", "aria-label", "alt"].map(a => e.getAttribute(a) ?? ""));
  const titles = [...host.querySelectorAll("svg title")].map(e => e.textContent ?? "");
  return [host.textContent ?? "", ...attrs, ...titles].join("\n");
}

describe("help texts in English", () => {
  it("article has no Polish diacritics", async () => {
    await toEn();
    show(<HelpArticle section="top" onClose={() => {}} />);
    const text = userText();
    for (const s of ["Two counting methods", "Why the results differ", "Layout options", "Vertical start", "Close"]) expect(text).toContain(s);
    expect(text).not.toMatch(DIACRITICS);
  });

  it("every diagram has an English label and notes", async () => {
    await toEn();
    show(<>
      <AreaDiagram /><LayoutDiagram /><OffcutDiagram /><DoorWallDiagram /><ViewAxisDiagram /><NoNarrowDiagram /><WallsMatchFloorDiagram />
    </>);
    const text = userText();
    for (const s of ["area ÷ tile + allowance", "left wall", "kerf = cutting allowance", "door: we start here", "before: narrow strip", "floor"]) expect(text).toContain(s);
    expect(text).not.toMatch(DIACRITICS);
  });
});
