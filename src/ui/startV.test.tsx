// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { computeLayout } from "../engine/results";
import type { Project } from "../engine/types";
import type { Action } from "../state/reducer";
import { TilesStep } from "./TilesStep";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

function mount(p: Project, dispatch: (a: Action) => void = () => {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={dispatch} />));
  return host;
}
const field = () => [...document.querySelectorAll("label.f")].find(l => l.textContent?.startsWith("Start w pionie")) ?? null;
const select = () => field()?.querySelector("select") ?? null;

describe("TilesStep: Start w pionie", () => {
  it("ściany: pole z opcjami od podłogi / od góry, domyślnie od podłogi", () => {
    mount(defaultProject());
    expect(field()).not.toBeNull();
    expect([...select()!.options].map(o => o.textContent)).toEqual(["od podłogi", "od góry"]);
    expect(select()!.value).toBe("floor");
    expect(select()!.disabled).toBe(false);
    expect(document.body.textContent).not.toContain("Dotyczy układu Prosto");
  });
  it("pokazuje zapisaną wartość", () => {
    const p = defaultProject();
    p.wallTiles = { ...p.wallTiles, startV: "top" };
    mount(p);
    expect(select()!.value).toBe("top");
  });
  it("podłoga: pola nie ma", () => {
    mount(defaultProject());
    const floorBtn = [...document.querySelectorAll("button")].find(b => b.textContent === "Podłoga")!;
    act(() => floorBtn.click());
    expect(field()).toBeNull();
  });
  it("ściany w układzie innym niż Prosto: lista nieaktywna i podpowiedź", () => {
    const p = defaultProject();
    p.wallTiles = { ...p.wallTiles, pattern: "diamond" };
    mount(p);
    expect(select()!.disabled).toBe(true);
    expect(document.body.textContent).toContain("Dotyczy układu Prosto");
  });
  it("zmiana wartości wysyła setTiles ze startV", () => {
    const actions: Action[] = [];
    mount(defaultProject(), a => actions.push(a));
    const el = select()!;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
    act(() => { setter.call(el, "top"); el.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(actions).toEqual([{ type: "setTiles", surface: "wall", patch: { startV: "top" } }]);
  });
});
