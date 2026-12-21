// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import i18n from "i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { computeLayout } from "../engine/results";
import { Header } from "./Header";
import { RoomStep } from "./RoomStep";
import { SurfaceStep } from "./SurfaceStep";
import { TilesFields } from "./TilesStep";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const noop = () => {};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

const show = (node: ReactNode) => act(() => { root.render(node); });
const toEn = () => act(async () => { await i18n.changeLanguage("en"); });

/** Visible text plus the text attributes that reach the user (title, aria-label, alt, placeholder). */
function userText(): string {
  const attrs = [...host.querySelectorAll("[title],[aria-label],[alt],[placeholder]")]
    .flatMap(e => ["title", "aria-label", "alt", "placeholder"].map(a => e.getAttribute(a) ?? ""));
  const titles = [...host.querySelectorAll("svg title")].map(e => e.textContent ?? "");
  return [host.textContent ?? "", ...attrs, ...titles].join("\n");
}
const click = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); });

describe("form texts in English", () => {
  it("Room step", async () => {
    await toEn();
    const p = defaultProject();
    show(<RoomStep project={p} issues={[]} dispatch={noop} open onToggle={noop} />);
    const text = userText();
    for (const s of ["Room", "Shape", "Rectangle", "L shape", "T shape", "Room height", "Tiles up to height"]) expect(text).toContain(s);
    expect(text).not.toMatch(DIACRITICS);
    show(<RoomStep project={p} issues={[]} dispatch={noop} open={false} onToggle={noop} />);
    expect(userText()).toContain("L shape, 178×283, h 269");
  });

  it("Surface step: wall with an opening, the type picker and the tiles", async () => {
    await toEn();
    const p = defaultProject();
    p.wallTiles = { ...p.wallTiles, chem: { ...p.wallTiles.chem, on: true } };
    show(<SurfaceStep project={p} issues={[]} layout={computeLayout(p)} picked="A" dispatch={noop} open onToggle={noop} />);
    click(host.querySelector(".op-tag")!);
    click(host.querySelector(".op-add")!);
    const text = userText();
    for (const s of ["Wall", "178 × 269 cm", "Openings", "✕ Cancel", "What to add?", "Door", "Window", "Zone", "Top edge of the window",
      "Tiles on all walls", "Straight", "Herringbone", "Layout options", "Count adhesive and grout", "Price", "Adhesive bag"])
      expect(text).toContain(s);
    expect(text).not.toMatch(DIACRITICS);
  });

  it("Surface step: floor title", async () => {
    await toEn();
    const p = defaultProject();
    show(<SurfaceStep project={p} issues={[]} layout={computeLayout(p)} picked="floor" dispatch={noop} open onToggle={noop} />);
    expect(userText()).toContain("Floor178 × 283 cm · 4.66 m²");
    expect(userText()).not.toMatch(DIACRITICS);
  });

  it("Tiles fields: floor, with the price unit from the currency", async () => {
    await toEn();
    const p = { ...defaultProject(), currency: "GBP" as const };
    p.floorTiles = { ...p.floorTiles, chem: { ...p.floorTiles.chem, on: true } };
    show(<TilesFields project={p} issues={[]} layout={computeLayout(p)} surface="floor" dispatch={noop} />);
    const text = userText();
    for (const s of ["Pattern", "Width", "Height", "Grout", "Rotation", "from the centre", "Allowance (from area)", "Pcs per pack",
      "Cutting allowance (from layout)", "Look of the floor", "Upload a floor tile photo", "Tile", "£/m²", "Applied", "Move up"])
      expect(text).toContain(s);
    expect(text).not.toMatch(DIACRITICS);
  });

  it("Header", async () => {
    await toEn();
    show(<Header onImport={noop} onExport={noop} onNew={noop} errors={[{ key: "errors.readFailed" }]} currency="PLN" onCurrency={noop} />);
    expect(host.querySelector("h1")!.textContent).toBe("Tile Planner");
    for (const l of ["Import", "Export", "New project", "Help: how we count tiles", "Settings"])
      expect(host.querySelector(`button[aria-label="${l}"]`), l).not.toBeNull();
    expect(userText()).toContain("Could not read the file.");
    expect(userText()).not.toMatch(DIACRITICS);
  });
});

describe("a language change reaches already mounted components", () => {
  it("SurfaceStep title (surfaceTitle, formatNumber) follows the language without a remount", async () => {
    const p = defaultProject();
    show(<SurfaceStep project={p} issues={[]} layout={computeLayout(p)} picked="B" dispatch={noop} open={false} onToggle={noop} />);
    const before = host.querySelector(".surface-title")!;
    expect(before.textContent).toBe("Ściana156 × 269 cm · 3,62 m²");
    await toEn();
    expect(host.querySelector(".surface-title")).toBe(before);
    expect(before.textContent).toBe("Wall156 × 269 cm · 3.62 m²");
  });

  it("RoomStep summary and shape labels follow the language", async () => {
    const p = defaultProject();
    show(<RoomStep project={p} issues={[]} dispatch={noop} open={false} onToggle={noop} />);
    expect(host.querySelector(".sum")!.textContent).toBe("Litera L, 178×283, h 269");
    await toEn();
    expect(host.querySelector(".sum")!.textContent).toBe("L shape, 178×283, h 269");
  });

  it("numbers in fields and opening tags change separator", async () => {
    const p = defaultProject();
    p.shape = { ...p.shape, roomHeight: 269.5 };
    show(<RoomStep project={p} issues={[]} dispatch={noop} open onToggle={noop} />);
    const height = () => [...host.querySelectorAll("input")].map(i => i.value);
    expect(height()).toContain("269,5");
    await toEn();
    expect(height()).toContain("269.5");
  });
});
