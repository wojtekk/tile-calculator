import { describe, expect, it } from "vitest";
import { defaultTiles } from "../engine/defaults";
import { diffText, glueHint, glueText, groutText, kgText, packNote, packsText, wasteHint } from "./resultText";

describe("resultText", () => {
  it("waste hint gives the range for each pattern", () => {
    expect(wasteHint("straight")).toBe("Poradniki: 5–10 %. W małych pomieszczeniach bierz górną granicę.");
    expect(wasteHint("diamond")).toContain("15–20 %");
    expect(wasteHint("herringbone")).toContain("15–25 %");
  });

  it("pack note shows m² per pack, or nothing without perPack", () => {
    expect(packNote(defaultTiles("floor"))).toBe("1,43 m² w paczce");
    expect(packNote({ ...defaultTiles("floor"), perPack: null })).toBeNull();
    expect(packNote({ ...defaultTiles("floor"), perPack: 0 })).toBeNull();
  });

  it("formats glue, grout and packs with Polish plurals", () => {
    expect(glueText(5, 109.4)).toBe("5 worków (109,4 kg)");
    expect(glueText(2, 30)).toBe("2 worki (30 kg)");
    expect(groutText(1, 1.6)).toBe("1 opakowanie (1,6 kg)");
    expect(kgText(0.04)).toBe("0 kg");
    expect(packsText(1)).toBe("1 paczka");
    expect(packsText(12)).toBe("12 paczek");
  });

  it("diff text carries the sign on both parts", () => {
    expect(diffText(10, 6.2)).toBe("+10 szt. (+6 %)");
    expect(diffText(-3, -4.6)).toBe("−3 szt. (−5 %)");
    expect(diffText(0, 0)).toBe("0 szt. (0 %)");
  });

  it("glue hint picks the trowel by the longer tile side", () => {
    expect(glueHint(59.8, 59.8)).toContain("Dla płytki 59,8 cm paca zębata 10–12 mm, zwykle 5–6 kg/m².");
    expect(glueHint(10, 30)).toContain("paca zębata 8 mm");
    expect(glueHint(10, 10)).toContain("6 mm, zwykle 2,5–3");
    expect(glueHint(30, 120)).toContain("12 mm, zwykle 7–8");
  });
});
