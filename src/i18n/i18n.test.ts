// @vitest-environment jsdom
import i18n from "i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LANG_KEY, availableLanguages, initI18n, setLanguage } from "./index";

function browserLanguages(langs: string[]) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(langs);
  vi.spyOn(navigator, "language", "get").mockReturnValue(langs[0] ?? "");
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("default language", () => {
  it("starts in English even when the browser prefers Polish", () => {
    browserLanguages(["pl-PL", "pl"]);
    initI18n();
    expect(i18n.language).toBe("en");
  });
  it("stored choice wins", () => {
    localStorage.setItem(LANG_KEY, "pl");
    browserLanguages(["fr"]);
    initI18n();
    expect(i18n.language).toBe("pl");
  });
  it("stale stored language falls back to English", () => {
    localStorage.setItem(LANG_KEY, "de");
    browserLanguages(["pl"]);
    initI18n();
    expect(i18n.language).toBe("en");
  });
  it("default language is not stored", () => {
    browserLanguages(["pl"]);
    initI18n();
    expect(localStorage.getItem(LANG_KEY)).toBeNull();
  });
});

describe("setLanguage", () => {
  it("stores and updates document", () => {
    setLanguage("en");
    expect(localStorage.getItem(LANG_KEY)).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(document.title).toBe("Tile Planner");
  });
});

describe("resources", () => {
  it("missing key falls back to English", () => {
    i18n.addResource("en", "translation", "test.only", "Only");
    expect(i18n.language).toBe("pl");
    expect(i18n.t("test.only")).toBe("Only");
  });
  it("lists available languages", () => {
    expect(availableLanguages()).toEqual([
      { code: "pl", name: "Polski" },
      { code: "en", name: "English" },
    ]);
  });
});

describe("setLanguage storage failure", () => {
  it("still changes the language when localStorage throws", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    try {
      expect(() => setLanguage("en")).not.toThrow();
      expect(i18n.resolvedLanguage).toBe("en");
    } finally { spy.mockRestore(); }
  });
});
