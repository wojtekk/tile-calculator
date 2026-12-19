import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { computeLayout } from "../engine/results";
import type { RuleId, RuleState } from "../engine/types";
import type { Action } from "../state/reducer";
import { LayoutOptions, RULE_LABELS } from "./LayoutOptions";
import { TilesStep } from "./TilesStep";

const noop = () => {};
const floorRules: RuleState[] = [
  { id: "doorWall", on: true }, { id: "noNarrow", on: true }, { id: "viewAxis", on: false }];
const wallRules: RuleState[] = [{ id: "noNarrow", on: true }, { id: "wallsMatchFloor", on: false }];

interface Opts { surface?: "floor" | "wall"; rules?: RuleState[]; straight?: boolean; hasDoor?: boolean; applied?: RuleId[]; dispatch?(a: Action): void }
const props = (o: Opts) => ({ surface: o.surface ?? "floor", rules: o.rules ?? floorRules, straight: o.straight ?? true,
  hasDoor: o.hasDoor ?? true, applied: o.applied ?? [], dispatch: o.dispatch ?? noop });
const render = (o: Opts = {}) => renderToStaticMarkup(<LayoutOptions {...props(o)} />);

/** Finds the first element in a rendered tree (function components are not expanded) matching the predicate. */
function find(node: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) { for (const c of node) { const f = find(c, pred); if (f) return f; } return null; }
  if (!isValidElement<Record<string, unknown>>(node)) return null;
  return pred(node) ? node : find(node.props.children as ReactNode, pred);
}

describe("panel Opcje układania", () => {
  it("podłoga: trzy zasady w kolejności, bez zasad ścian", () => {
    const html = render();
    expect(html).toContain("Opcje układania");
    const at = (["doorWall", "noNarrow", "viewAxis"] as RuleId[]).map(id => html.indexOf(RULE_LABELS[id].replace("<", "&lt;")));
    expect(at.every(i => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(html).not.toContain(RULE_LABELS.wallsMatchFloor);
    expect(html).toContain("Zacznij od ściany z drzwiami wejściowymi");
    expect(html).toContain("Wyśrodkuj na osi widoku od drzwi");
  });

  it("strzałki: pierwszy ▲ i ostatni ▼ wyłączone, aria-label obecne", () => {
    const html = render();
    const btn = (label: string) => html.split("<button").find(b => b.includes(`aria-label="${label}"`)) ?? "";
    expect(btn("Przesuń wyżej: Zacznij od ściany z drzwiami wejściowymi")).toContain('disabled=""');
    expect(btn("Przesuń niżej: Wyśrodkuj na osi widoku od drzwi")).toContain('disabled=""');
    const mid = btn("Przesuń wyżej: Unikaj wąskich pasków (&lt; ⅓ płytki)");
    expect(mid).not.toBe("");
    expect(mid).not.toContain('disabled=""');
    const first = btn("Przesuń niżej: Zacznij od ściany z drzwiami wejściowymi");
    expect(first).not.toBe("");
    expect(first).not.toContain('disabled=""');
  });

  it("zaznaczone pola zgodne z on", () => {
    const html = render();
    expect(html.match(/type="checkbox"[^>]*checked=""/g)).toHaveLength(2);
    expect(html).toMatch(/checked=""[^>]*\/> Zacznij od ściany/);
    expect(html).not.toMatch(/checked=""[^>]*\/> Wyśrodkuj/);
  });

  it("Zastosowano: opisy zasad w kolejności listy", () => {
    expect(render({ applied: ["noNarrow", "doorWall"] })).toContain("Zastosowano: od ściany z drzwiami, bez wąskich pasków");
    expect(render()).not.toContain("Zastosowano");
  });

  it("brak drzwi: linia tylko na podłodze", () => {
    const line = "Brak drzwi — zasady o drzwiach pominięte.";
    expect(render({ hasDoor: false })).toContain(line);
    expect(render({ hasDoor: true })).not.toContain(line);
    expect(render({ surface: "wall", rules: wallRules, hasDoor: false })).not.toContain(line);
  });

  it("podpowiedź o progu tylko na podłodze", () => {
    expect(render()).toContain("fugi przechodziły przez próg");
    expect(render({ surface: "wall", rules: wallRules })).not.toContain("przez próg");
  });

  it("nie Prosto: napis i wyłączone pola", () => {
    const html = render({ straight: false });
    expect(html).toContain("Dotyczy układu Prosto");
    expect(html.match(/<input[^>]*disabled=""/g)).toHaveLength(3);
    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(6);
    expect(render()).not.toContain("Dotyczy układu Prosto");
  });

  it("ściany: dwie zasady ścian", () => {
    const html = render({ surface: "wall", rules: wallRules });
    expect(html).toContain("Unikaj wąskich pasków (&lt; ⅓ płytki)");
    expect(html).toContain("Pionowe fugi ścian w linii z fugami podłogi");
    expect(html).not.toContain("Zacznij od ściany");
  });

  it("przełączenie i strzałka wysyłają setRule i moveRule", () => {
    const sent: Action[] = [];
    const tree = LayoutOptions(props({ dispatch: a => sent.push(a) }));
    const box = find(tree, e => e.type === "input" && e.props.checked === false)!;
    (box.props.onChange as (e: { target: { checked: boolean } }) => void)({ target: { checked: true } });
    const down = find(tree, e => e.props["aria-label"] === "Przesuń niżej: Zacznij od ściany z drzwiami wejściowymi")!;
    (down.props.onClick as () => void)();
    expect(sent).toEqual([
      { type: "setRule", surface: "floor", id: "viewAxis", on: true },
      { type: "moveRule", surface: "floor", id: "doorWall", dir: 1 },
    ]);
  });
});

describe("TilesStep z panelem", () => {
  it("domyślny projekt: panel i podpis Start", () => {
    const p = defaultProject();
    const html = renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />);
    expect(html).toContain("Opcje układania");
    expect(html).toContain("używane, gdy żadna zasada nie ma zastosowania");
  });
});
