import { describe, expect, it } from "vitest";
import { bandStyle } from "./contrast";

describe("bandStyle", () => {
  it("jasny kolor płytek dostaje czarny tekst bez cienia", () => {
    const s = bandStyle("#E9E1D3");
    expect(s.background).toBe("#E9E1D3");
    expect(s.color).toBe("#111");
    expect(s.textShadow).toBeUndefined();
  });

  it("ciemny kolor płytek dostaje biały tekst bez cienia", () => {
    const s = bandStyle("#3B4750");
    expect(s.background).toBe("#3B4750");
    expect(s.color).toBe("#fff");
    expect(s.textShadow).toBeUndefined();
  });

  it("środkowa szarość: biały tekst z cieniem, bo żaden kolor nie daje 4,5:1", () => {
    const s = bandStyle("#777777");
    expect(s.color).toBe("#fff");
    expect(s.textShadow).toBeDefined();
  });

  it.each(["", "red", "#12", "#000", "black", "rgb(20,20,20)", "url(https://example.com/x.png)"])(
    "zapis spoza #rrggbb %j nie rzuca i daje czarny tekst na jasnym tle zastępczym", (input) => {
    const s = bandStyle(input);
    expect(s.background).toBe("#fff");
    expect(s.color).toBe("#111");
    expect(s.textShadow).toBeUndefined();
  });
});
