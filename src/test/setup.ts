import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import i18n from "i18next";
import { afterEach, beforeEach, expect } from "vitest";
import { initI18n } from "../i18n";

(globalThis as { window?: unknown }).window ??= globalThis;

const dir = join(process.cwd(), "public/locales");
for (const file of readdirSync(dir).filter((f) => f.endsWith(".js")).sort().reverse()) {
  new Function("window", readFileSync(join(dir, file), "utf8"))(globalThis.window);
}

initI18n({ lng: "pl" });

/** Keys that no language (fallback included) could translate. A test that queries a missing key on purpose calls `allowMissingKeys()`. */
const missing: string[] = [];
let missingAllowed = false;
export const allowMissingKeys = () => { missingAllowed = true; };

// initI18n replaces the options on every call, so the recorder is re-applied after each init.
const record = (lngs: readonly string[], _ns: string, key: string) => { missing.push(`${key} (${lngs.join(", ")})`); };
const hook = () => { i18n.options.saveMissing = true; i18n.options.missingKeyHandler = record; };
i18n.on("initialized", hook);
hook();

afterEach(() => {
  const found = missing.splice(0);
  const allowed = missingAllowed;
  missingAllowed = false;
  if (!allowed) expect(found, "i18n keys missing in every language").toEqual([]);
});

beforeEach(async () => {
  await i18n.changeLanguage("pl");
});
