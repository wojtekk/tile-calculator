import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

describe("dist build (file://)", () => {
  const out = mkdtempSync(join(tmpdir(), "planner-dist-"));

  beforeAll(async () => {
    await build({ logLevel: "silent", build: { outDir: out, emptyOutDir: true } });
  }, 60_000);

  afterAll(() => {
    rmSync(out, { recursive: true, force: true });
  });

  test("is a multi-file static build that works from file://", () => {
    expect(existsSync(join(out, "index.html"))).toBe(true);
    expect(existsSync(join(out, "locales/pl.js"))).toBe(true);
    expect(existsSync(join(out, "locales/en.js"))).toBe(true);
    const html = readFileSync(join(out, "index.html"), "utf8");
    expect(html).not.toMatch(/type="module"/);
    expect(html).not.toMatch(/crossorigin/);
    expect(html.indexOf("locales/pl.js")).toBeLessThan(html.search(/assets\/[^"]+\.js/));
    expect(readdirSync(join(out, "assets")).filter((f) => f.endsWith(".js"))).toHaveLength(1);
  });

  test("CSS is a separate file linked from index.html, not injected by JS", () => {
    const assets = readdirSync(join(out, "assets"));
    const css = assets.filter((f) => f.endsWith(".css"));
    expect(css).toHaveLength(1);
    const html = readFileSync(join(out, "index.html"), "utf8");
    expect(html).toContain(`<link rel="stylesheet" href="./assets/${css[0]}"`);
    const js = readFileSync(join(out, "assets", assets.find((f) => f.endsWith(".js"))!), "utf8");
    // react-dom itself calls createElement("style"), so check for the app's own CSS instead.
    expect(js).not.toContain("--glaze");
    expect(readFileSync(join(out, "assets", css[0]), "utf8")).toContain("--glaze");
  });
});
