/** Prostokąt w cm: szerokość × wysokość, bez obrotu. */
export interface Rect { w: number; h: number }

const EPS = 1e-6;

/**
 * Ile płytek potrzeba na docinki, gdy resztki jednej płytki można użyć na kolejne.
 * Pierwsze dopasowanie od największego docinka; cięcia gilotynowe; każde cięcie
 * zabiera `margin` cm. Docinek o pełnym wymiarze płytki nie wymaga cięcia w tym kierunku.
 */
export function tilesForCuts(cuts: Rect[], tile: Rect, margin: number): number {
  const sorted = [...cuts].sort((p, q) => q.w * q.h - p.w * p.h);
  const free: Rect[] = [];
  let count = 0;
  for (const c of sorted) {
    let i = free.findIndex((f) => c.w <= f.w + EPS && c.h <= f.h + EPS);
    if (i < 0) {
      count++;
      free.push({ ...tile });
      i = free.length - 1;
    }
    const f = free.splice(i, 1)[0];
    const rw = c.w >= f.w - EPS ? 0 : f.w - c.w - margin;
    const rh = c.h >= f.h - EPS ? 0 : f.h - c.h - margin;
    const horizontal: Rect[] = [{ w: f.w, h: rh }, { w: rw, h: c.h }];
    const vertical: Rect[] = [{ w: rw, h: f.h }, { w: c.w, h: rh }];
    const biggest = (rs: Rect[]) => Math.max(...rs.map((r) => (r.w > EPS && r.h > EPS ? r.w * r.h : 0)));
    const split = biggest(vertical) > biggest(horizontal) ? vertical : horizontal;
    free.push(...split.filter((r) => r.w > EPS && r.h > EPS));
  }
  return count;
}
