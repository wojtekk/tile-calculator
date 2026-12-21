export const CURRENCIES = ["PLN", "EUR", "USD", "GBP", "SEK", "NOK", "DKK", "CHF", "CZK"] as const;
export type CurrencyCode = typeof CURRENCIES[number];

export const isCurrency = (x: unknown): x is CurrencyCode =>
  typeof x === "string" && (CURRENCIES as readonly string[]).includes(x);

export interface DefaultPrices { pricePerM2: number; bagPrice: number; packPrice: number }

/** Rough, rounded starting prices per currency. PLN matches the original hard-coded values. */
export const DEFAULT_PRICES: Record<CurrencyCode, DefaultPrices> = {
  PLN: { pricePerM2: 120, bagPrice: 70, packPrice: 35 },
  EUR: { pricePerM2: 30, bagPrice: 16, packPrice: 8 },
  USD: { pricePerM2: 32, bagPrice: 18, packPrice: 9 },
  GBP: { pricePerM2: 26, bagPrice: 14, packPrice: 7 },
  SEK: { pricePerM2: 330, bagPrice: 180, packPrice: 90 },
  NOK: { pricePerM2: 340, bagPrice: 190, packPrice: 95 },
  DKK: { pricePerM2: 220, bagPrice: 120, packPrice: 60 },
  CHF: { pricePerM2: 28, bagPrice: 15, packPrice: 8 },
  CZK: { pricePerM2: 750, bagPrice: 420, packPrice: 210 },
};

const EURO_AREA = ["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"];
const REGION_CURRENCY: Record<string, CurrencyCode> = {
  PL: "PLN", SE: "SEK", NO: "NOK", DK: "DKK", GB: "GBP", US: "USD", CH: "CHF", CZ: "CZK",
  ...Object.fromEntries(EURO_AREA.map(r => [r, "EUR" as const])),
};

/** Currency for the browser's first language tag; anything unknown or malformed gives EUR. Never throws. */
export function detectCurrency(languages: readonly string[]): CurrencyCode {
  try {
    const region = new Intl.Locale(languages[0]).maximize().region;
    return (region && REGION_CURRENCY[region]) || "EUR";
  } catch {
    return "EUR";
  }
}
