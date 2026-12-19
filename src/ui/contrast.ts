export type BandStyle = {
  background: string;
  color: "#fff" | "#111";
  textShadow?: string;
};

const HEX = /^#[0-9a-f]{6}$/i;
const MIN_CONTRAST = 4.5;
const INK_LUMINANCE = 0.0056; // luminancja #111

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

function ratio(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Styl paska w kolorze płytek: tekst biały albo czarny, zależnie od wyższego kontrastu WCAG. */
export function bandStyle(tileColor: string): BandStyle {
  // Zapis spoza #rrggbb (np. ręcznie edytowany plik) nie trafia do CSS: jasne tło zastępcze gwarantuje czytelny tekst.
  if (!HEX.test(tileColor)) return { background: "#fff", color: "#111" };
  const l = luminance(tileColor);
  const white = ratio(l, 1);
  const ink = ratio(l, INK_LUMINANCE);
  const useWhite = white > ink;
  const style: BandStyle = { background: tileColor, color: useWhite ? "#fff" : "#111" };
  if (Math.max(white, ink) < MIN_CONTRAST) {
    style.textShadow = useWhite ? "0 1px 2px rgba(0,0,0,.35)" : "0 1px 2px rgba(255,255,255,.5)";
  }
  return style;
}
