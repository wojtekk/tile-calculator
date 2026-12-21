import { describe, expect, it } from "vitest";

type Locale = { name: string; translation: Record<string, string> };
const locales = (window as unknown as { PLANNER_LOCALES: Record<string, Locale> }).PLANNER_LOCALES;

const SUFFIX = /_(one|few|many|other)$/;
const base = (k: string) => k.replace(SUFFIX, "");
const baseKeys = (tr: Record<string, string>) => new Set(Object.keys(tr).map(base));
const set = (s: string, re: RegExp) => [...new Set([...s.matchAll(re)].map(m => m[0]))].sort();
const vars = (s: string) => set(s, /\{\{[^}]+\}\}/g);
const tags = (s: string) => set(s, /<\/?[a-zA-Z][^>]*>/g);
const suffixesOf = (tr: Record<string, string>, b: string) =>
  Object.keys(tr).filter(k => k !== b && base(k) === b && SUFFIX.test(k)).map(k => k.match(SUFFIX)![1]).sort();

const pl = locales.pl.translation;
const others = Object.entries(locales).filter(([code]) => code !== "pl");

describe("locale files", () => {
  it("define pl and en", () => {
    expect(Object.keys(locales)).toEqual(expect.arrayContaining(["pl", "en"]));
    for (const l of Object.values(locales)) expect(l.name).toBeTruthy();
  });

  for (const [code, { translation: tr }] of others) {
    describe(code, () => {
      it("has the same keys as pl (ignoring plural suffixes)", () => {
        const a = baseKeys(pl), b = baseKeys(tr);
        expect([...a].filter(k => !b.has(k))).toEqual([]);
        expect([...b].filter(k => !a.has(k))).toEqual([]);
      });

      it("uses the right plural forms", () => {
        const want = code === "en" ? ["one", "other"] : null;
        for (const k of baseKeys(tr)) {
          const got = suffixesOf(tr, k);
          if (got.length === 0) continue;
          if (want) expect(got, k).toEqual([...want].sort());
        }
      });

      it("has the same placeholders and tags as pl", () => {
        const plByBase = new Map<string, string[]>();
        for (const [k, v] of Object.entries(pl)) plByBase.set(base(k), [...(plByBase.get(base(k)) ?? []), v]);
        const union = (vs: string[], f: (s: string) => string[]) => [...new Set(vs.flatMap(f))].sort();
        const trByBase = new Map<string, string[]>();
        for (const [k, v] of Object.entries(tr)) trByBase.set(base(k), [...(trByBase.get(base(k)) ?? []), v]);
        for (const [k, vs] of trByBase) {
          const pv = plByBase.get(k);
          if (!pv) continue;
          // Plural forms can drop {{count}} in one form (e.g. "one"), so compare per key, not per form.
          expect(union(vs, vars), `vars ${k}`).toEqual(union(pv, vars));
          expect(union(vs, tags), `tags ${k}`).toEqual(union(pv, tags));
        }
      });
    });
  }

  it("pl has one/few/many (and other) for each plural key", () => {
    for (const k of baseKeys(pl)) {
      const got = suffixesOf(pl, k);
      if (got.length === 0) continue;
      expect(got, k).toEqual(expect.arrayContaining(["few", "many", "one"]));
    }
  });
});
