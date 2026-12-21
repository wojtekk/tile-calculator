const NUMBER_RE = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;

/** null for empty/whitespace text, NaN for invalid input, otherwise the number (accepts "," and "."). */
export function parseNumber(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  if (!NUMBER_RE.test(t)) return NaN;
  return Number(t.replace(",", "."));
}

export const round1 = (v: number): number => Math.round(v * 10) / 10;
