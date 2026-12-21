import i18n from "i18next";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

export type Fmt = {
  num(v: number, maxFrac?: number): string;
  m2(cm2: number): string;
  money(v: number): string;
  unitPrice(v: number): string;
  /** Currency symbol for field units, e.g. "zł" or "£". */
  symbol: string;
};

const formats = new Map<string, Intl.NumberFormat>();

function cached(key: string, make: () => Intl.NumberFormat): Intl.NumberFormat {
  let f = formats.get(key);
  if (!f) { f = make(); formats.set(key, f); }
  return f;
}

export function makeFmt(lang: string, currency: string): Fmt {
  const number = (min: number, max: number) =>
    cached(`n|${lang}|${min}|${max}`, () => new Intl.NumberFormat(lang, { useGrouping: false, minimumFractionDigits: min, maximumFractionDigits: max }));
  const cur = (min: number, max: number) =>
    cached(`c|${lang}|${currency}|${min}|${max}`, () => new Intl.NumberFormat(lang, { style: "currency", currency, minimumFractionDigits: min, maximumFractionDigits: max }));
  return {
    num: (v, maxFrac = 1) => number(0, maxFrac).format(v),
    m2: (cm2) => number(2, 2).format(cm2 / 10000),
    money: (v) => cur(0, 0).format(v),
    unitPrice: (v) => cur(0, 2).format(v),
    symbol: cur(0, 0).formatToParts(0).find(p => p.type === "currency")?.value ?? currency,
  };
}

export function useFmt(currency: string): Fmt {
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? i18n.language;
  return useMemo(() => makeFmt(lang, currency), [lang, currency]);
}

/** Formatters for the current language, for code outside React components (not reactive to a language change). */
export function currentFmt(currency = "PLN"): Fmt {
  return makeFmt(i18n.resolvedLanguage ?? i18n.language, currency);
}
