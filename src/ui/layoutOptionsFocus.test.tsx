// @vitest-environment jsdom
import { useReducer } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { RuleState } from "../engine/types";
import type { Action } from "../state/reducer";
import { LayoutOptions } from "./LayoutOptions";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const start: RuleState[] = [
  { id: "doorWall", on: true }, { id: "noNarrow", on: true }, { id: "viewAxis", on: false }];

function Harness() {
  const [rules, dispatch] = useReducer((s: RuleState[], a: Action) => {
    if (a.type !== "moveRule") return s;
    const l = [...s], i = l.findIndex(x => x.id === a.id), j = i + a.dir;
    if (j < 0 || j >= l.length) return s;
    [l[i], l[j]] = [l[j], l[i]];
    return l;
  }, start);
  return <LayoutOptions surface="floor" rules={rules} straight hasDoor applied={[]} dispatch={dispatch} />;
}

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

const btn = (id: string, dir: number) => document.querySelector<HTMLButtonElement>(`button[data-rule="${id}"][data-dir="${dir}"]`)!;

describe("LayoutOptions arrow focus", () => {
  it("keeps focus on the moved rule's arrow, switching direction at an edge", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(<Harness />));

    const order = () => [...document.querySelectorAll("li .toggle")].map(e => e.textContent!.trim());
    act(() => btn("doorWall", 1).click());
    expect(order()[1]).toContain("drzwiami");
    expect(document.activeElement).toBe(btn("doorWall", 1));
    act(() => btn("doorWall", 1).click());
    expect(order()[2]).toContain("drzwiami");
    // at the bottom the down arrow is disabled, so focus moves to the up arrow
    expect(btn("doorWall", 1).disabled).toBe(true);
    expect(document.activeElement).toBe(btn("doorWall", -1));
    act(() => btn("doorWall", -1).click());
    expect(document.activeElement).toBe(btn("doorWall", -1));
    act(() => btn("doorWall", -1).click());
    expect(order()[0]).toContain("drzwiami");
    expect(btn("doorWall", -1).disabled).toBe(true);
    expect(document.activeElement).toBe(btn("doorWall", 1));
  });

  it("przełączenie i strzałka wysyłają setRule i moveRule", () => {
    const sent: Action[] = [];
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(<LayoutOptions surface="floor" rules={start} straight hasDoor applied={[]} dispatch={a => sent.push(a)} />));
    act(() => host.querySelector<HTMLInputElement>('input[type="checkbox"]:not(:checked)')!.click());
    act(() => btn("doorWall", 1).click());
    expect(sent).toEqual([
      { type: "setRule", surface: "floor", id: "viewAxis", on: true },
      { type: "moveRule", surface: "floor", id: "doorWall", dir: 1 },
    ]);
  });
});
