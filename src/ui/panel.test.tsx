// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { defaultProject } from "../engine/defaults";
import i18n from "i18next";
import { RoomStep, roomSummary } from "./RoomStep";
import { Step } from "./Step";
import { surfaceTitle } from "./SurfaceStep";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Step", () => {
  it("otwarta pokazuje treść, a nie podsumowanie", () => {
    const html = renderToStaticMarkup(<Step title="T" summary="S" open onToggle={() => {}}><p>treść</p></Step>);
    expect(html).toContain("treść");
    expect(html).not.toContain("S</span>");
    expect(html).toContain('aria-expanded="true"');
  });
  it("trójkąt: rozwinięta w dół, zwinięta w prawo", () => {
    const o = renderToStaticMarkup(<Step title="T" open onToggle={() => {}}><p>x</p></Step>);
    const c = renderToStaticMarkup(<Step title="T" open={false}><p>x</p></Step>);
    expect(o).toContain('<span class="n"><svg');
    expect(o).not.toContain("caret closed");
    expect(c).toContain("caret closed");
  });
  it("zwinięta chowa treść i pokazuje podsumowanie", () => {
    const html = renderToStaticMarkup(<Step title="T" summary="Podsumowanie" open={false}><p>treść</p></Step>);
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
  it("pomieszczenie: liczby z przecinkiem dziesiętnym", () => {
    const q = { ...p, shape: { ...p.shape, dims: { ...p.shape.dims, A: 250.5 }, roomHeight: 260.5 } };
    expect(roomSummary(q)).toContain("250,5");
    expect(roomSummary(q)).toContain("h 260,5");
  });
});

describe("tytuł sekcji Powierzchnia", () => {
  const p = defaultProject();
  it("ściana: wymiar (długość × wysokość pokoju) i powierzchnia płytek netto", () => {
    expect(surfaceTitle(p, "B")).toEqual({ name: "Ściana", dims: "156 × 269 cm · 3,62 m²" });
    // Ściana A ma okno 83×71: powierzchnia jest netto.
    expect(surfaceTitle(p, "A").dims).toMatch(/^178 × 269 cm · \d,\d\d m²$/);
    expect(surfaceTitle(p, "A").dims).not.toContain("4,13");
  });
  it("ściana bez płytek: sam wymiar", () => {
    const q = defaultProject();
    q.walls.B = { ...q.walls.B!, tiled: false };
    expect(surfaceTitle(q, "B")).toEqual({ name: "Ściana", dims: "156 × 269 cm" });
  });
  it("podłoga: obrys jak ściana i powierzchnia", () => {
    expect(surfaceTitle(p, "floor")).toEqual({ name: "Podłoga", dims: "178 × 283 cm · 4,66 m²" });
  });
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
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
    const click = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    click(host.querySelector('.wallplan [aria-label="Ściana B"]')!);
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
    expect(host.querySelector(".op-row")).not.toBeNull();
    act(() => toggles()[0].click());
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
    // A second click on the open header folds it; another click unfolds it again.
    act(() => toggles()[0].click());
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["false", "false"]);
    act(() => toggles()[0].click());
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
    act(() => toggles()[1].click());
    act(() => toggles()[1].click());
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["false", "false"]);
    act(() => toggles()[1].click());
    // The header names the picked wall, with its size and tiled area.
    expect(host.querySelectorAll(".step-toggle .n svg").length).toBe(2);
    expect(toggles()[1].textContent).toContain("Ściana156 × 269 cm · 3,62 m²");
    // The floor is clickable too and swaps the section's content.
    click(host.querySelector('.wallplan [aria-label="Podłoga"]')!);
    expect(toggles().map(b => b.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
    expect(host.querySelector('.wallplan [aria-label="Podłoga"]')!.getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelector(".op-row")).toBeNull();
    expect(toggles()[1].textContent).toContain("Podłoga178 × 283 cm · 4,66 m²");
    expect(host.querySelector(".wall-line")).toBeNull();
    act(() => root.unmount());
    host.remove();
  });
});

describe("RoomStep: domyślna wysokość płytek ponad pomieszczeniem", () => {
  const html = () => {
    const p = defaultProject();
    p.defaultTileHeight = p.shape.roomHeight + 10;
    return renderToStaticMarkup(<RoomStep project={p} issues={[]} dispatch={() => {}} open onToggle={() => {}} />);
  };

  it("pokazuje komunikat z klucza w PL i w EN", async () => {
    expect(html()).toContain("Wysokość płytek nie może przekraczać wysokości pomieszczenia.");
    await i18n.changeLanguage("en");
    expect(html()).toContain("The tile height cannot exceed the room height.");
  });
});
