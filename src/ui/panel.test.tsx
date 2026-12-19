// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { defaultProject } from "../engine/defaults";
import { roomSummary } from "./RoomStep";
import { Step } from "./Step";
import { tilesSummary } from "./TilesStep";
import { wallSummary } from "./WallsStep";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Step", () => {
  it("otwarta pokazuje treść, a nie podsumowanie", () => {
    const html = renderToStaticMarkup(<Step n={1} title="T" summary="S" open onToggle={() => {}}><p>treść</p></Step>);
    expect(html).toContain("treść");
    expect(html).not.toContain("S</span>");
    expect(html).toContain('aria-expanded="true"');
  });
  it("zwinięta chowa treść i pokazuje podsumowanie", () => {
    const html = renderToStaticMarkup(<Step n={1} title="T" summary="Podsumowanie" open={false}><p>treść</p></Step>);
    expect(html).not.toContain("treść");
    expect(html).toContain("Podsumowanie");
    expect(html).toContain('aria-expanded="false"');
  });
});

describe("podsumowania zwiniętych sekcji", () => {
  const p = defaultProject();
  it("pomieszczenie: kształt, dwa wymiary i wysokość", () => {
    expect(roomSummary(p)).toBe("Litera L, 178×283, h 269");
  });
  it("ściana: litera i długość", () => expect(wallSummary(p, "A")).toMatch(/^Ściana A, .+ cm$/));
  it("płytki: rozmiar", () => expect(tilesSummary(p)).toBe(`${p.wallTiles.a}×${p.wallTiles.b} cm`));
});

describe("panel w App", () => {
  it("jeden szkic na górze; kliknięcie ściany otwiera sekcję Ściany", () => {
    localStorage.clear();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(<App />));
    expect(host.querySelectorAll(".wallplan").length).toBe(1);
    const toggles = () => [...host.querySelectorAll<HTMLButtonElement>(".step-toggle")];
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["true", "false", "false"]);
    const wall = host.querySelector<SVGElement>('.wallplan [role="button"]')!;
    act(() => { wall.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["false", "true", "false"]);
    act(() => toggles()[2].click());
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["false", "false", "true"]);
    act(() => root.unmount());
    host.remove();
  });
});
