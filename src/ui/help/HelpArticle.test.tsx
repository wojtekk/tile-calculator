// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "i18next";
import type { RuleId } from "../../engine/types";
import { ruleLabel } from "../LayoutOptions";
import { HelpArticle } from "./HelpArticle";
import { HelpButton, HelpContext } from "./HelpContext";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(node));
}
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

const scroll = vi.fn();
beforeEach(() => { scroll.mockClear(); Element.prototype.scrollIntoView = scroll; });
const esc = () => act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });

describe("HelpArticle", () => {
  it("renders both sections, every rule label and all diagrams", () => {
    mount(<HelpArticle section="top" onClose={() => {}} />);
    const text = document.body.textContent!;
    for (const id of ["doorWall", "noNarrow", "viewAxis", "wallsMatchFloor"] as RuleId[]) expect(text).toContain(ruleLabel(i18n.t, id));
    expect(text).toContain("Z powierzchni");
    expect(text).toContain("Z ułożenia");
    expect(document.getElementById("help-methods")).not.toBeNull();
    expect(document.getElementById("help-options")).not.toBeNull();
    expect(document.querySelectorAll('svg[role="img"]').length).toBe(7);
    expect(text).toContain("resztka");
    expect(text).toContain("zapas na cięcie");
    expect(text).toContain("Start w pionie");
    expect(text).not.toContain("zużywa");
    expect(document.querySelector('[role="dialog"]')!.getAttribute("aria-modal")).toBe("true");
  });

  it("closes via the X button in the sticky title bar, Esc and the backdrop, but not on a click inside", () => {
    const onClose = vi.fn();
    mount(<HelpArticle section="top" onClose={onClose} />);
    const close = document.querySelector<HTMLButtonElement>(".help-head button[aria-label=\"Zamknij\"]")!;
    act(() => close.click());
    expect(onClose).toHaveBeenCalledTimes(1);
    esc();
    expect(onClose).toHaveBeenCalledTimes(2);
    act(() => document.querySelector<HTMLElement>(".modal")!.click());
    expect(onClose).toHaveBeenCalledTimes(2);
    act(() => document.querySelector<HTMLElement>(".modal-backdrop")!.click());
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("stops listening for Esc after it is unmounted", () => {
    const onClose = vi.fn();
    mount(<HelpArticle section="top" onClose={onClose} />);
    act(() => root!.unmount());
    root = null;
    esc();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("focuses Zamknij on open and returns focus to the opener on unmount", () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    mount(<HelpArticle section="top" onClose={() => {}} />);
    expect(document.activeElement!.getAttribute("aria-label")).toBe("Zamknij");
    act(() => root!.unmount());
    root = null;
    expect(document.activeElement).toBe(opener);
  });

  it("scrolls to the section that was asked for", () => {
    const target = () => (scroll.mock.contexts.at(-1) as HTMLElement | undefined)?.id;
    mount(<HelpArticle section="options" onClose={() => {}} />);
    expect(target()).toBe("help-options");
    act(() => root!.unmount()); root = null; scroll.mockClear();
    mount(<HelpArticle section="results" onClose={() => {}} />);
    expect(target()).toBe("help-methods");
  });

  it("traps Tab: the only focusable control is Zamknij, so Tab and Shift+Tab are cancelled", () => {
    mount(<HelpArticle section="top" onClose={() => {}} />);
    for (const shiftKey of [false, true]) {
      const ev = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
      act(() => { document.dispatchEvent(ev); });
      expect(ev.defaultPrevented).toBe(true);
      expect(document.activeElement!.getAttribute("aria-label")).toBe("Zamknij");
    }
  });

  it("does not throw where scrollIntoView is missing (jsdom)", () => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    expect(() => mount(<HelpArticle section="options" onClose={() => {}} />)).not.toThrow();
  });
});

describe("HelpArticle in English", () => {
  it("shows the English heading and keeps <b> in the figure captions", async () => {
    await act(async () => { await i18n.changeLanguage("en"); });
    mount(<HelpArticle section="top" onClose={() => {}} />);
    expect(document.querySelector("h2")!.textContent).toBe("How we count tiles");
    const first = document.querySelector("figcaption")!;
    expect(first.querySelector("b")!.textContent).toBe("By area.");
    expect(first.textContent).not.toContain("<b>");
  });

  it("switches PL to EN while open", async () => {
    mount(<HelpArticle section="top" onClose={() => {}} />);
    expect(document.querySelector("h2")!.textContent).toBe("Jak liczymy płytki");
    await act(async () => { await i18n.changeLanguage("en"); });
    expect(document.querySelector("h2")!.textContent).toBe("How we count tiles");
    expect(document.querySelector('[role="dialog"]')!.getAttribute("aria-label")).toBe("Help: tile layout and counting");
  });
});

describe("HelpButton", () => {
  it("opens its section and prevents the default (so a surrounding <summary> does not toggle)", () => {
    const open = vi.fn();
    mount(<HelpContext.Provider value={{ open }}><details open><summary>x<HelpButton section="options" label="Pomoc: test" /></summary></details></HelpContext.Provider>);
    const b = document.querySelector<HTMLButtonElement>('button[aria-label="Pomoc: test"]')!;
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
    act(() => { b.dispatchEvent(ev); });
    expect(open).toHaveBeenCalledWith("options");
    expect(ev.defaultPrevented).toBe(true);
  });

  it("does nothing harmful without a provider", () => {
    mount(<HelpButton section="top" label="Pomoc: test" />);
    expect(() => act(() => document.querySelector<HTMLButtonElement>("button")!.click())).not.toThrow();
  });
});
