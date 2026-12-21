// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LANG_KEY } from "../i18n";
import { CURRENCIES, type CurrencyCode } from "../config/currencies";
import { SettingsMenu } from "./SettingsMenu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let onCurrency: (c: CurrencyCode) => void;

beforeEach(() => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  onCurrency = vi.fn();
  act(() => { root.render(<SettingsMenu currency="PLN" onCurrency={onCurrency} />); });
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

const button = () => host.querySelector<HTMLButtonElement>("button.tool")!;
const panel = () => host.querySelector(".settings-panel");
const options = (el: HTMLSelectElement) => [...el.options].map(o => o.textContent);

function change(el: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("SettingsMenu", () => {
  it("opens and closes", () => {
    expect(button().getAttribute("aria-label")).toBe("Ustawienia");
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(panel()).toBeNull();
    act(() => { button().click(); });
    expect(panel()).not.toBeNull();
    expect(button().getAttribute("aria-expanded")).toBe("true");
    act(() => { document.activeElement && (document.activeElement as HTMLElement).blur(); });
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(button());
    act(() => { button().click(); });
    expect(panel()).not.toBeNull();
    act(() => { document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); });
    expect(panel()).toBeNull();
  });

  it("language select lists own-language names", () => {
    act(() => { button().click(); });
    const sel = host.querySelector<HTMLSelectElement>("select[name=language]")!;
    expect(options(sel)).toEqual(["Polski", "English"]);
    expect(sel.value).toBe("pl");
    change(sel, "en");
    expect(button().getAttribute("aria-label")).toBe("Settings");
    expect(localStorage.getItem(LANG_KEY)).toBe("en");
    expect(host.querySelector<HTMLSelectElement>("select[name=language]")!.value).toBe("en");
  });

  it("currency select", () => {
    act(() => { button().click(); });
    const sel = host.querySelector<HTMLSelectElement>("select[name=currency]")!;
    const opts = [...sel.options];
    expect(opts.map(o => o.value)).toEqual([...CURRENCIES]);
    expect(options(sel)).toContain("SEK – korona szwedzka");
    for (const o of opts) expect(o.textContent!.startsWith(o.value)).toBe(true);
    expect(sel.value).toBe("PLN");
    change(sel, "SEK");
    expect(onCurrency).toHaveBeenCalledWith("SEK");
  });
});
