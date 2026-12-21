import i18n from "i18next";
import { describe, expect, it } from "vitest";
import { defaultTiles } from "../engine/defaults";
import { makeFmt } from "../i18n/format";
import { diffText, glueHint, glueText, groutText, kgText, packNote, packsText, wasteHint } from "./resultText";

const t = i18n.t.bind(i18n);
const f = makeFmt("pl", "PLN");

describe("resultText", () => {
  it("waste hint gives the range for each pattern", () => {
    expect(wasteHint(t, "straight")).toBe("Poradniki: 5–10 %. W małych pomieszczeniach bierz górną granicę.");
    expect(wasteHint(t, "diamond")).toContain("15–20 %");
    expect(wasteHint(t, "herringbone")).toContain("15–25 %");
  });

  it("pack note shows m² per pack, or nothing without perPack", () => {
    expect(packNote(t, f, defaultTiles("floor"))).toBe("1,43 m² w paczce");
    expect(packNote(t, f, { ...defaultTiles("floor"), perPack: null })).toBeNull();
    expect(packNote(t, f, { ...defaultTiles("floor"), perPack: 0 })).toBeNull();
  });

  it("formats glue, grout and packs with Polish plurals", () => {
    expect(glueText(t, f, 5, 109.4)).toBe("5 worków (109,4 kg)");
    expect(glueText(t, f, 2, 30)).toBe("2 worki (30 kg)");
    expect(groutText(t, f, 1, 1.6)).toBe("1 opakowanie (1,6 kg)");
    expect(kgText(f, 0.04)).toBe("0 kg");
    expect(packsText(t, 1)).toBe("1 paczka");
    expect(packsText(t, 5)).toBe("5 paczek");
    expect(packsText(t, 12)).toBe("12 paczek");
  });

  it("formats packs, glue and grout in English", async () => {
    await i18n.changeLanguage("en");
    const en = makeFmt("en", "PLN");
    expect(packsText(t, 5)).toBe("5 packs");
    expect(packsText(t, 1)).toBe("1 pack");
    expect(glueText(t, en, 5, 109.4)).toBe("5 bags (109.4 kg)");
    expect(groutText(t, en, 1, 1.6)).toBe("1 pack (1.6 kg)");
    expect(packNote(t, en, defaultTiles("floor"))).toBe("1.43 m² per pack");
  });

  it("diff text carries the sign on both parts", () => {
    expect(diffText(t, 10, 6.2)).toBe("+10 szt. (+6 %)");
    expect(diffText(t, -3, -4.6)).toBe("−3 szt. (−5 %)");
    expect(diffText(t, 0, 0)).toBe("0 szt. (0 %)");
  });

  it("glue hint picks the trowel by the longer tile side", () => {
    expect(glueHint(t, f, 59.8, 59.8)).toContain("Dla płytki 59,8 cm paca zębata 10–12 mm, zwykle 5–6 kg/m².");
    expect(glueHint(t, f, 10, 30)).toContain("paca zębata 8 mm");
    expect(glueHint(t, f, 10, 10)).toContain("6 mm, zwykle 2,5–3");
    expect(glueHint(t, f, 30, 120)).toContain("12 mm, zwykle 7–8");
  });

  it("glue hint in English uses decimal points", async () => {
    await i18n.changeLanguage("en");
    expect(glueHint(t, makeFmt("en", "PLN"), 10, 10)).toContain("2.5–3 kg/m²");
  });
});
