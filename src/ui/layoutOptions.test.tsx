import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProject } from "../engine/defaults";
import { computeLayout } from "../engine/results";
import { newOpening } from "../engine/openings";
import type { Project, RuleId, RuleState } from "../engine/types";
import type { Action } from "../state/reducer";
import { LayoutOptions, RULE_LABELS } from "./LayoutOptions";
import { OpeningCard } from "./OpeningCard";
import { TilesStep } from "./TilesStep";
import { WallsStep } from "./WallsStep";

const noop = () => {};
const floorRules: RuleState[] = [
  { id: "doorWall", on: true }, { id: "noNarrow", on: true }, { id: "viewAxis", on: false }];
const wallRules: RuleState[] = [{ id: "noNarrow", on: true }, { id: "wallsMatchFloor", on: false }];

interface Opts { surface?: "floor" | "wall"; rules?: RuleState[]; straight?: boolean; hasDoor?: boolean; applied?: RuleId[]; pitchDiffers?: boolean; dispatch?(a: Action): void }
const props = (o: Opts) => ({ surface: o.surface ?? "floor", rules: o.rules ?? floorRules, straight: o.straight ?? true,
  hasDoor: o.hasDoor ?? true, applied: o.applied ?? [], pitchDiffers: o.pitchDiffers, dispatch: o.dispatch ?? noop });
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

  it("ściany: podpowiedź o tej samej płytce tylko gdy rozstaw się różni", () => {
    const hint = "Pełne wyrównanie tylko przy tej samej płytce i fudze na ścianach i podłodze.";
    expect(render({ surface: "wall", rules: wallRules, pitchDiffers: true })).toContain(hint);
    expect(render({ surface: "wall", rules: wallRules, pitchDiffers: false })).not.toContain(hint);
    expect(render({ surface: "wall", rules: wallRules })).not.toContain(hint);
    expect(render({ surface: "floor", pitchDiffers: true })).not.toContain(hint);
  });
});

describe("TilesStep z panelem", () => {
  it("domyślny projekt: panel i podpis Start", () => {
    const p = defaultProject();
    const html = renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />);
    expect(html).toContain("Opcje układania");
    expect(html).toContain("Gdy żadna z opcji układania poniżej nie wyznacza startu, płytki układamy od środka.");
    expect(html).not.toContain('class="hint">używane');
  });

  it("podpowiedź Startu jest poza polem (nie rozciąga rzędu) i zależy od wyboru", () => {
    const p = defaultProject();
    p.wallTiles = { ...p.wallTiles, start: "corner" };
    const html = renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />);
    expect(html).toContain("Gdy żadna z opcji układania poniżej nie wyznacza startu, płytki układamy od lewego narożnika.");
    const label = html.slice(html.indexOf("Start<"), html.indexOf("Obrót"));
    expect(label).not.toContain("opcji układania");
  });
});

describe("TilesStep: podpowiedź o Starcie", () => {
  const phrase = "nie wyznacza startu";
  const html = (p: Project) => renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />);
  it("znika, gdy wszystkie opcje układania są wyłączone", () => {
    const p = defaultProject();
    p.layoutRules = { ...p.layoutRules, wall: p.layoutRules.wall.map(r => ({ ...r, on: false })) };
    expect(html(p)).not.toContain(phrase);
  });
  it("znika, gdy układ nie jest Prosto (opcje nie działają)", () => {
    const p = defaultProject();
    p.wallTiles = { ...p.wallTiles, pattern: "diamond" };
    expect(html(p)).not.toContain(phrase);
  });
});

describe("TilesStep: podpowiedź o rozstawie", () => {
  const hint = "Pełne wyrównanie tylko przy tej samej płytce i fudze na ścianach i podłodze.";
  const html = (p: Project) => renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />);
  const withRule = (on: boolean): Project => {
    const p = defaultProject();
    p.wallTiles = { ...p.wallTiles, grout: 2 };
    p.floorTiles = { ...p.floorTiles, grout: 3, pattern: "straight" };
    p.layoutRules = { ...p.layoutRules, wall: p.layoutRules.wall.map(r => r.id === "wallsMatchFloor" ? { ...r, on } : r) };
    return p;
  };
  it("brak, gdy zasada wyłączona (świeży projekt)", () => {
    expect(html(defaultProject())).not.toContain(hint);
    expect(html(withRule(false))).not.toContain(hint);
  });
  it("jest, gdy zasada włączona, podłoga Prosto i rozstaw inny", () => {
    expect(html(withRule(true))).toContain(hint);
  });
  it("brak, gdy podłoga nie jest Prosto", () => {
    const p = withRule(true);
    p.floorTiles = { ...p.floorTiles, pattern: "herringbone" };
    expect(html(p)).not.toContain(hint);
  });
});

describe("Drzwi wejściowe na karcie drzwi", () => {
  type CardProps = Parameters<typeof OpeningCard>[0];
  const cardProps = (type: "door" | "window" | "zone", extra: Partial<CardProps> = {}): CardProps =>
    ({ opening: newOpening(type, "A"), neighbours: ["A", "B"], issues: [], onChange: noop, onRemove: noop, ...extra });
  const cardHtml = (type: "door" | "window" | "zone", extra: Partial<CardProps> = {}) =>
    renderToStaticMarkup(<OpeningCard {...cardProps(type, extra)} />);
  const entryBox = (html: string) => html.match(/<input[^>]*type="checkbox"[^>]*>\s*Drzwi wejściowe/)?.[0] ?? null;

  it("drzwi z onEntryChange: pole zaznaczone tylko gdy entry", () => {
    expect(entryBox(cardHtml("door", { entry: false, onEntryChange: noop }))).not.toBeNull();
    expect(entryBox(cardHtml("door", { entry: false, onEntryChange: noop }))).not.toContain("checked");
    expect(entryBox(cardHtml("door", { entry: true, onEntryChange: noop }))).toContain("checked");
  });
  it("okno i strefa nigdy nie mają pola; karta bez propsa jak dotąd", () => {
    expect(cardHtml("window", { entry: true, onEntryChange: noop })).not.toContain("Drzwi wejściowe");
    expect(cardHtml("zone", { entry: true, onEntryChange: noop })).not.toContain("Drzwi wejściowe");
    expect(cardHtml("door")).not.toContain("Drzwi wejściowe");
  });
  it("przełączenie wywołuje onEntryChange z nową wartością", () => {
    const calls: boolean[] = [];
    const el = OpeningCard(cardProps("door", { entry: false, onEntryChange: on => calls.push(on) }));
    const box = find(el, e => e.type === "input" && e.props.type === "checkbox" && e.props.checked === false
      && !e.props.disabled);
    (box!.props.onChange as (e: { target: { checked: boolean } }) => void)({ target: { checked: true } });
    expect(calls).toEqual([true]);
  });

  const wallsHtml = (p: Project) =>
    renderToStaticMarkup(<WallsStep project={p} issues={[]} wallId="E" onSelect={noop} dispatch={noop} />);
  const HINT = "Używane jako wejściowe, dopóki nie wskażesz innych drzwi.";
  it("WallsStep, entryDoorId null: podpowiedź na ścianie E i pole odznaczone", () => {
    const html = wallsHtml(defaultProject());
    expect(html).toContain(`<p class="hint">${HINT}</p>`);
    expect(entryBox(html)).not.toBeNull();
    expect(entryBox(html)).not.toContain("checked");
  });
  it("WallsStep, entryDoorId door-1: pole zaznaczone, bez podpowiedzi", () => {
    const html = wallsHtml({ ...defaultProject(), entryDoorId: "door-1" });
    expect(entryBox(html)).toContain("checked");
    expect(html).not.toContain(HINT);
  });
  it("WallsStep, nieaktualne id: jak brak wskazania", () => {
    const html = wallsHtml({ ...defaultProject(), entryDoorId: "gone" });
    expect(html).toContain(HINT);
    expect(entryBox(html)).not.toContain("checked");
  });
  it("WallsStep wysyła setEntryDoor z id drzwi, a odznaczenie z null", () => {
    const sent: Action[] = [];
    const el = WallsStep({ project: defaultProject(), issues: [], wallId: "E", onSelect: noop, dispatch: a => sent.push(a) });
    const card = find(el, e => e.type === OpeningCard && (e.props.opening as { id: string }).id === "door-1")!;
    (card.props.onEntryChange as (on: boolean) => void)(true);
    (card.props.onEntryChange as (on: boolean) => void)(false);
    expect(sent).toEqual([{ type: "setEntryDoor", id: "door-1" }, { type: "setEntryDoor", id: null }]);
  });
});

describe("TilesStep: zapas na cięcie", () => {
  const html = (p: Project) => renderToStaticMarkup(<TilesStep project={p} issues={[]} layout={computeLayout(p)} dispatch={noop} />);
  it("pole tylko dla Prosto", () => {
    const p = defaultProject();
    expect(html(p)).toContain("Zapas na cięcie (z ułożenia)");
    p.wallTiles = { ...p.wallTiles, a: 60, b: 20, pattern: "herringbone" };
    expect(html(p)).not.toContain("Zapas na cięcie");
  });
});
