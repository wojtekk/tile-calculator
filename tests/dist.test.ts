import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { beforeAll, describe, expect, test } from "vitest";

describe("dist build (file://)", () => {
  const out = mkdtempSync(join(tmpdir(), "planner-dist-"));

  beforeAll(async () => {
    await build({ logLevel: "silent", build: { outDir: out, emptyOutDir: true } });
  }, 60_000);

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
});
