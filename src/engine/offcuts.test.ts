import { describe, expect, test } from "vitest";
import { tilesForCuts } from "./offcuts";

const T = { w: 60, h: 60 };

describe("tilesForCuts", () => {
  test("brak docinków → 0", () => expect(tilesForCuts([], T, 1)).toBe(0));

  test("dwa paski 20×60 z jednej płytki", () =>
    expect(tilesForCuts([{ w: 20, h: 60 }, { w: 20, h: 60 }], T, 1)).toBe(1));

  test("margines blokuje: dwa paski 30×60", () => {
    expect(tilesForCuts([{ w: 30, h: 60 }, { w: 30, h: 60 }], T, 1)).toBe(2);
    expect(tilesForCuts([{ w: 30, h: 60 }, { w: 30, h: 60 }], T, 0)).toBe(1);
  });

  test("bez obrotu o 90°", () =>
    // płytka 60×30: po 50×30 zostaje 9×30; 30×9 zmieściłby się tylko obrócony
    expect(tilesForCuts([{ w: 50, h: 30 }, { w: 30, h: 9 }], { w: 60, h: 30 }, 1)).toBe(2));

  test("kierunek cięcia zostawia większą resztkę", () =>
    // po 50×35: poziomo → 60×24 i 9×35; pionowo → 9×60 i 50×24
    expect(tilesForCuts([{ w: 50, h: 35 }, { w: 55, h: 20 }], T, 1)).toBe(1));

  test("pełna szerokość z tolerancją", () =>
    // brak cięcia w poziomie; w pionie zostaje 60−30−1 = 29
    expect(tilesForCuts([{ w: 60 - 1e-9, h: 30 }, { w: 60 - 1e-9, h: 29 }], T, 1)).toBe(1));

  test("docinki są pakowane od największego", () =>
    expect(tilesForCuts([{ w: 10, h: 10 }, { w: 55, h: 55 }], T, 1)).toBe(
      tilesForCuts([{ w: 55, h: 55 }, { w: 10, h: 10 }], T, 1),
    ));
});
