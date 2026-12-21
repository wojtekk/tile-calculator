import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import i18n from "i18next";
import { beforeEach } from "vitest";
import { initI18n } from "../i18n";

(globalThis as { window?: unknown }).window ??= globalThis;

const dir = join(process.cwd(), "public/locales");
for (const file of readdirSync(dir).filter((f) => f.endsWith(".js")).sort().reverse()) {
  new Function("window", readFileSync(join(dir, file), "utf8"))(globalThis.window);
}

initI18n({ lng: "pl" });

beforeEach(async () => {
  await i18n.changeLanguage("pl");
});
