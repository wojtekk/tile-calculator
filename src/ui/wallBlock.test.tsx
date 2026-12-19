// @vitest-environment jsdom
import { act, useReducer } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import type { Project } from "../engine/types";
import { reducer, type Action } from "../state/reducer";
import { WallBlock } from "./WallsStep";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

/** Mounts WallBlock on a live reducer, so adding and removing openings really changes the project. */
function mount(wallId: string, start: Project = defaultProject(), log: Action[] = []) {
  function Host() {
    const [project, dispatch] = useReducer((p: Project, a: Action) => { log.push(a); return reducer(p, a); }, start);
    return <WallBlock project={project} issues={[]} wallId={wallId} dispatch={dispatch} />;
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<Host />));
  return host;
}
const q = <T extends Element>(sel: string) => document.querySelector<T>(sel);
const addBtn = () => q<HTMLButtonElement>(".op-add")!;
const pick = (label: string) => [...document.querySelectorAll<HTMLButtonElement>(".op-pick button")].find(b => b.textContent?.startsWith(label))!;
const entryBox = () => [...document.querySelectorAll<HTMLInputElement>(".opening input[type=checkbox]")]
  .find(i => i.parentElement?.textContent?.includes("Drzwi wejściowe")) ?? null;

const resetBtn = () => q<HTMLButtonElement>(".tile-line .reset")!;

describe("WallBlock: nagłówek i wysokość płytek", () => {
  it("nagłówek: Ściana oraz długość × wysokość pokoju (szare)", () => {
    mount("A");
    const head = q(".wall-line")!;
    expect(head.querySelector("b")!.textContent).toBe("Ściana");
    expect(head.querySelector(".dims")!.textContent).toBe("178 × 269 cm");
    expect(head.querySelector("input")).toBeNull();
  });

  it("wiersz „Płytki do”: checkbox, pole wysokości, bez starej notki", () => {
    mount("A");
    const line = q(".tile-line")!;
    expect(line.textContent).toContain("Płytki do");
    expect(line.querySelector("input[type=checkbox]")!.getAttribute("aria-label")).toBe("Kładziemy płytki na tej ścianie");
    expect(line.querySelector(".h-field input")).not.toBeNull();
    expect(q(".def-note")).toBeNull();
  });

  it("wysokość domyślna: szara pigułka „domyślna”, bez przycisku", () => {
    mount("A");
    expect(q(".tile-line .reset-state")!.textContent).toBe("domyślna");
    expect(q(".tile-line button.reset")).toBeNull();
  });

  it("wysokość zmieniona: pigułka z wartością domyślną, klik przywraca", () => {
    const start = defaultProject();
    start.walls.A = { ...start.walls.A!, tileHeight: 180, customHeight: true };
    const log: Action[] = [];
    mount("A", start, log);
    expect(resetBtn().textContent).toContain("232 cm");
    act(() => resetBtn().click());
    expect(log).toContainEqual({ type: "resetWallHeight", wallId: "A" });
    expect(q(".tile-line .reset-state")!.textContent).toBe("domyślna");
  });
});

describe("WallBlock: otwory", () => {
  it("ściana bez otworów: „brak” i przycisk + Dodaj, bez wyboru typu", () => {
    mount("B");
    expect(q(".op-row .none")!.textContent).toBe("brak");
    expect(addBtn().textContent).toBe("+ Dodaj");
    expect(q(".op-pick")).toBeNull();
  });

  it("Dodaj pokazuje trzy typy, a ten sam przycisk staje się Anuluj", () => {
    mount("A");
    act(() => addBtn().click());
    expect([...document.querySelectorAll(".op-pick button")].map(b => b.textContent))
      .toEqual(["Drzwibez płytek", "Oknopłytki wokół", "Strefaosobny wzór"]);
    expect(addBtn().textContent).toBe("✕ Anuluj");
    act(() => addBtn().click());
    expect(q(".op-pick")).toBeNull();
    expect(addBtn().textContent).toBe("+ Dodaj");
  });

  it("Esc zamyka wybór typu", () => {
    mount("A");
    act(() => addBtn().click());
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(q(".op-pick")).toBeNull();
  });

  it("wybór typu dodaje otwór, chowa wybór i od razu rozwija jego kartę", () => {
    const log: Action[] = [];
    mount("B", defaultProject(), log);
    act(() => addBtn().click());
    act(() => pick("Okno").click());
    expect(log).toContainEqual({ type: "addOpening", wallId: "B", openingType: "window" });
    expect(q(".op-pick")).toBeNull();
    expect(q(".opening header")!.textContent).toContain("Okno");
    expect(q(".op-tag")!.getAttribute("aria-expanded")).toBe("true");
    expect(q(".op-row .none")).toBeNull();
  });

  it("tag pokazuje wymiary W × H i rozwija oraz zwija kartę", () => {
    mount("E");
    const tag = q<HTMLButtonElement>(".op-tag")!;
    expect(tag.textContent).toMatch(/\d+ × \d+/);
    expect(q(".opening")).toBeNull();
    act(() => tag.click());
    expect(q(".opening")).not.toBeNull();
    act(() => tag.click());
    expect(q(".opening")).toBeNull();
  });

  it("karta ma pola w dwóch kolumnach i ikonę usuwania", () => {
    mount("E");
    act(() => q<HTMLButtonElement>(".op-tag")!.click());
    expect(q(".opening .grid2")).not.toBeNull();
    expect(q(".opening .grid3")).toBeNull();
    const del = q<HTMLButtonElement>(".opening header .x")!;
    expect(del.textContent).toBe("");
    expect(del.getAttribute("title")).toBe("Usuń");
  });

  it("Od ściany: opcje lewej i prawej, wartością nadal jest id ściany", () => {
    mount("E");
    act(() => q<HTMLButtonElement>(".op-tag")!.click());
    const opts = [...q<HTMLSelectElement>("select.from")!.options];
    expect(opts.map(o => o.textContent)).toEqual(["lewej", "prawej"]);
    expect(opts.every(o => /^[A-Z]$/.test(o.value))).toBe(true);
  });

  it("usunięcie zwija kartę i wraca „brak”", () => {
    const start = defaultProject();
    start.walls.A = { ...start.walls.A!, openings: [] };
    mount("A", start);
    act(() => addBtn().click());
    act(() => pick("Strefa").click());
    act(() => q<HTMLButtonElement>(".opening header .x")!.click());
    expect(q(".opening")).toBeNull();
    expect(q(".op-row .none")).not.toBeNull();
  });
});

describe("WallBlock: drzwi wejściowe", () => {
  const HINT = "Używane jako wejściowe, dopóki nie wskażesz innych drzwi.";
  it("entryDoorId null: podpowiedź na ścianie E i pole odznaczone", () => {
    mount("E");
    act(() => q<HTMLButtonElement>(".op-tag")!.click());
    expect(document.body.textContent).toContain(HINT);
    expect(entryBox()!.checked).toBe(false);
  });
  it("entryDoorId door-1: pole zaznaczone, bez podpowiedzi", () => {
    mount("E", { ...defaultProject(), entryDoorId: "door-1" });
    act(() => q<HTMLButtonElement>(".op-tag")!.click());
    expect(entryBox()!.checked).toBe(true);
    expect(document.body.textContent).not.toContain(HINT);
  });
  it("nieaktualne id: jak brak wskazania", () => {
    mount("E", { ...defaultProject(), entryDoorId: "gone" });
    act(() => q<HTMLButtonElement>(".op-tag")!.click());
    expect(document.body.textContent).toContain(HINT);
    expect(entryBox()!.checked).toBe(false);
  });
  it("przełączenie wysyła setEntryDoor z id drzwi, a odznaczenie z null", () => {
    const log: Action[] = [];
    mount("E", defaultProject(), log);
    act(() => q<HTMLButtonElement>(".op-tag")!.click());
    act(() => entryBox()!.click());
    act(() => entryBox()!.click());
    expect(log.filter(a => a.type === "setEntryDoor"))
      .toEqual([{ type: "setEntryDoor", id: "door-1" }, { type: "setEntryDoor", id: null }]);
  });
});
