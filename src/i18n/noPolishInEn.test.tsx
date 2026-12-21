// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import i18n from "i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { defaultProject, DEFAULT_DIMS } from "../engine/defaults";
import { newOpening } from "../engine/openings";
import { wallIds } from "../engine/shape";
import { saveProject } from "../state/storage";
import { HelpArticle } from "../ui/help/HelpArticle";

vi.mock("../viz/Scene3D", () => ({ Scene3D: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
// Polish words without diacritics that the diacritics check cannot catch (case-sensitive).
const POLISH_WORDS = /\b(Razem|netto|szt\.|Prosto|okno|drzwi|strefa|Ściana|paczk)/;
const ATTRS = ["aria-label", "title", "placeholder", "alt"];

let host: HTMLDivElement;
let root: Root;
beforeEach(async () => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { await i18n.changeLanguage("en"); });
});
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

function userText(): string {
  const attrs = [...host.querySelectorAll(ATTRS.map(a => `[${a}]`).join(","))]
    .flatMap(e => ATTRS.map(a => e.getAttribute(a) ?? ""));
  const options = [...host.querySelectorAll("option")].map(o => o.textContent ?? "");
  // Text nodes are joined with newlines: plain textContent glues cells together ("0.55Razem") and defeats \b.
  const nodes: string[] = [];
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n.textContent ?? "");
  return [...nodes, ...attrs, ...options].join("\n");
}
// Raw i18n keys ("units.chemPacks_other") show up when a key is missing; prefixes come from the loaded resources.
const keyPrefixes = [...new Set(Object.keys(window.PLANNER_LOCALES!.pl.translation).map(k => k.split(".")[0]))];
const RAW_KEY = new RegExp(`\\b(${keyPrefixes.join("|")})\\.[A-Za-z]`);
function expectEnglish(text: string) {
  expect(text.match(RAW_KEY)?.[0] ?? null, "raw i18n key").toBeNull();
  expect(text.match(DIACRITICS)?.[0] ?? null, "diacritic").toBeNull();
  expect(text.match(POLISH_WORDS)?.[0] ?? null, "Polish word").toBeNull();
}
const click = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
const button = (text: string) => [...host.querySelectorAll("button")].find(b => b.textContent === text)!;

describe("no Polish text in the English UI", () => {
  it("App: T-shaped room, every wall tiled with openings, herringbone", () => {
    const p = defaultProject();
    p.shape = { ...p.shape, kind: "T", dims: { ...DEFAULT_DIMS.T } };
    p.walls = Object.fromEntries(wallIds("T").map(id => [id, {
      ...p.walls.A, tiled: true, openings: id === "A" ? [newOpening("window", "A"), newOpening("door", "A")] : [],
    }])) as typeof p.walls;
    p.wallTiles = { ...p.wallTiles, pattern: "herringbone" };
    p.floorTiles = { ...p.floorTiles, pattern: "diamond" };
    saveProject(p);
    walkApp();
  });

  it("App: room and surface steps, every stage view, settings", () => walkApp());

  function walkApp() {
    act(() => root.render(<App />));
    expectEnglish(userText());
    const toggles = host.querySelectorAll<HTMLButtonElement>(".step-toggle");
    for (const i of [0, 1]) { click(toggles[i]); expectEnglish(userText()); }
    for (const tab of ["List", "Cost", "Wall", "Floor", "3D"]) {
      const b = [...host.querySelectorAll(".seg button")].find(x => x.textContent!.startsWith(tab));
      expect(b, `tab ${tab}`).toBeTruthy();
      click(b!);
      expectEnglish(userText());
    }
    click(host.querySelector(`button[aria-label="Settings"]`)!);
    expectEnglish(userText());
  }

  it("HelpArticle", () => {
    act(() => root.render(<HelpArticle section="top" onClose={() => {}} />));
    expectEnglish(userText());
  });
});
