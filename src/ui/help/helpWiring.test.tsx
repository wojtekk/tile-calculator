// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../App";
import { LayoutOptions } from "../LayoutOptions";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
function mountApp() {
  localStorage.clear();
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<App />));
}
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

const helpBtn = (label: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const dialog = () => document.querySelector('[role="dialog"]');

describe("help entry points", () => {
  it("header icon opens the article and Zamknij closes it", () => {
    mountApp();
    expect(dialog()).toBeNull();
    act(() => helpBtn("Pomoc: jak liczymy płytki")!.click());
    expect(dialog()).not.toBeNull();
    act(() => document.querySelector<HTMLButtonElement>("button[aria-label=\"Zamknij\"]")!.click());
    expect(dialog()).toBeNull();
  });

  it("icon in Opcje układania opens the article without collapsing the panel", () => {
    mountApp();
    // Opcje układania live in the "Płytki na wszystkich ścianach" fold of section 2; both start collapsed.
    act(() => document.querySelectorAll<HTMLButtonElement>(".step-toggle")[1].click());
    act(() => document.querySelector<HTMLButtonElement>(".fold-row")!.click());
    const details = document.querySelector<HTMLDetailsElement>("details.layout-options")!;
    const b = helpBtn("Pomoc: opcje układania")!;
    expect(details.querySelector("summary")!.contains(b)).toBe(true);
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
    act(() => { b.dispatchEvent(ev); });
    expect(ev.defaultPrevented).toBe(true);
    expect(details.open).toBe(true);
    expect(dialog()).not.toBeNull();
  });

  it("icon next to Różnica metod opens the article", () => {
    mountApp();
    const b = helpBtn("Pomoc: różnica między metodami");
    expect(b).not.toBeNull();
    act(() => b!.click());
    expect(dialog()).not.toBeNull();
  });

  it("LayoutOptions renders without a provider", () => {
    const html = renderToStaticMarkup(
      <LayoutOptions surface="floor" rules={[{ id: "noNarrow", on: true }]} straight hasDoor applied={[]} dispatch={() => {}} />);
    expect(html).toContain("Opcje układania");
  });
});
