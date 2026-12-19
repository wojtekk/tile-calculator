import { describe, expect, test } from "vitest";
import type { RevealStrip } from "./areas";
import { revealTiles } from "./reveals";

const s = (length: number, depth: number, kind: RevealStrip["kind"] = "side"): RevealStrip =>
  ({ openingId: "o", kind, length, depth });

describe("revealTiles", () => {
  test("okno domyślne → 3 płytki", () =>
    expect(revealTiles([s(71, 18), s(71, 18), s(83, 18, "top"), s(83, 18, "sill")], 59.8, 59.8, 2)).toBe(3));
  test("wariant B wygrywa", () => expect(revealTiles([s(170, 20)], 30, 60, 0)).toBe(2));
  test("tylko B (d > S)", () => expect(revealTiles([s(170, 40)], 30, 60, 0)).toBe(6));
  test("d > L → układ prosty", () => expect(revealTiles([s(170, 70)], 30, 60, 0)).toBe(12));
  test("brak pasów", () => expect(revealTiles([], 59.8, 59.8, 2)).toBe(0));
});
