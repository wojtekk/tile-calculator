import { useTranslation } from "react-i18next";

export type Fmt = {
  num(v: number, maxFrac?: number): string;
  m2(cm2: number): string;
  money(v: number): string;
  unitPrice(v: number): string;
};

export function makeFmt(lang: string, currency: string): Fmt {
  const number = (min: number, max: number) =>
    new Intl.NumberFormat(lang, { useGrouping: false, minimumFractionDigits: min, maximumFractionDigits: max });
  const cur = (min: number, max: number) =>
    new Intl.NumberFormat(lang, { style: "currency", currency, minimumFractionDigits: min, maximumFractionDigits: max });
  return {
    num: (v, maxFrac = 1) => number(0, maxFrac).format(v),
    m2: (cm2) => number(2, 2).format(cm2 / 10000),
    money: (v) => cur(0, 0).format(v),
    unitPrice: (v) => cur(0, 2).format(v),
  };
}

export function useFmt(currency: string): Fmt {
  const { i18n } = useTranslation();
  return makeFmt(i18n.language, currency);
}
