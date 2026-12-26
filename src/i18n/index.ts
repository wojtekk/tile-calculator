import i18n, { type i18n as I18n } from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import type { LocaleFile } from "./window";

export type { LocaleFile };

export const LANG_KEY = "planner-plytek/lang";

let pluginsRegistered = false;

function locales(): Record<string, LocaleFile> {
  return window.PLANNER_LOCALES ?? {};
}

function syncDocument() {
  if (typeof document === "undefined" || !document.documentElement) return;
  document.documentElement.lang = i18n.language;
  document.title = i18n.t("app.title");
}

export function initI18n(opts: { lng?: string } = {}): I18n {
  if (!pluginsRegistered) {
    i18n.use(LanguageDetector).use(initReactI18next);
    i18n.on("languageChanged", syncDocument);
    pluginsRegistered = true;
  }
  const all = locales();
  const resources = Object.fromEntries(
    Object.entries(all).map(([code, file]) => [code, { translation: file.translation }]),
  );
  i18n.init({
    initAsync: false,
    resources,
    supportedLngs: Object.keys(all),
    fallbackLng: "en",
    load: "languageOnly",
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    lng: opts.lng,
    // Development only: a key missing in every language (the fallback included) is reported in the console.
    ...(import.meta.env.DEV ? {
      saveMissing: true,
      missingKeyHandler: (lngs: readonly string[], _ns: string, key: string) =>
        console.warn(`[i18n] missing key "${key}" (${lngs.join(", ")})`),
    } : {}),
    // Only a language picked in Settings is used; without one the app starts in English (fallbackLng), whatever the browser prefers.
    detection: {
      order: ["localStorage"],
      lookupLocalStorage: LANG_KEY,
      caches: [],
    },
  });
  return i18n;
}

export function availableLanguages(): { code: string; name: string }[] {
  return Object.entries(locales()).map(([code, file]) => ({ code, name: file.name }));
}

export function setLanguage(code: string): void {
  void i18n.changeLanguage(code);
  try {
    localStorage.setItem(LANG_KEY, code);
  } catch {
    // Storage unavailable (private mode, quota): the language still changes for this session.
  }
}
