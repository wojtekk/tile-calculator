const NUMBER_RE = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;

/** null for empty/whitespace text, NaN for invalid input, otherwise the number (accepts "," and "."). */
export function parseNumber(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  if (!NUMBER_RE.test(t)) return NaN;
  return Number(t.replace(",", "."));
}

export const round1 = (v: number): number => Math.round(v * 10) / 10;

/** cm² -> "19,89" (m², two decimals, pl-PL). */
export const m2 = (cm2: number): string =>
  (cm2 / 1e4).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const zl = (v: number): string => v.toLocaleString("pl-PL", { maximumFractionDigits: 0 }) + " zł";

/** Polish plural form of a word only (no number). */
export const plN = (n: number, one: string, few: string, many: string): string =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;
