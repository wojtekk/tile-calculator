// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import i18n from "i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { newOpening } from "../engine/openings";
import { computeLayout } from "../engine/results";
import { FloorPlan } from "./FloorPlan";
import { WallElevation } from "./WallElevation";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const show = (node: ReactNode) => act(() => { root.render(node); });
const toEn = () => act(async () => { await i18n.changeLanguage("en"); });
const userText = () => [host.textContent ?? "", ...[...host.querySelectorAll("[aria-label]")].map(e => e.getAttribute("aria-label")!)].join("\n");

describe("views in English", () => {
  it("FloorPlan: caption, aria-label and the placeholder", async () => {
    await toEn();
    const p = defaultProject();
    show(<FloorPlan shape={p.shape} layout={null} tiles={p.floorTiles} />);
    const text = userText();
    expect(text).toContain("Floor · view from above");
    expect(text).toContain("The tiles cannot be laid out. Fix the data marked in the form.");
    expect(text).not.toMatch(DIACRITICS);
  });

  it("WallElevation: caption, opening labels, tile line and the no-tiles note", async () => {
    await toEn();
    const p = defaultProject();
    p.walls.A = { ...p.walls.A, tiled: true, openings: [{ ...newOpening("window", "A"), width: 80, height: 100 }] };
    const layout = computeLayout(p);
    const wall = layout.report.walls.find(w => w.id === "A")!;
    show(<WallElevation wall={wall} layout={layout.walls.A} roomHeight={p.shape.roomHeight} tiles={p.wallTiles} wallColor={p.wallColor} />);
    const text = userText();
    expect(text).toContain("Wall A · view from inside the room");
    expect(text).toContain("window 80 × ");
    expect(text).toContain("from left");
    expect(text).toContain("tiles up to");
    expect(text).not.toMatch(DIACRITICS);
    show(<WallElevation wall={{ ...wall, hasTiles: false }} layout={undefined} roomHeight={p.shape.roomHeight} tiles={p.wallTiles} wallColor={p.wallColor} />);
    expect(userText()).toContain("You are not tiling this wall");
    expect(host.querySelector("svg")!.getAttribute("aria-label")).toBe("Wall A");
  });

  it("WallElevation formats numbers per language", async () => {
    await toEn();
    const p = defaultProject();
    const layout = computeLayout(p);
    const wall = { ...layout.report.walls.find(w => w.id === "A")!, length: 250.5 };
    show(<WallElevation wall={wall} layout={undefined} roomHeight={p.shape.roomHeight} tiles={p.wallTiles} wallColor={p.wallColor} />);
    expect(userText()).toContain("250.5");
  });
});
