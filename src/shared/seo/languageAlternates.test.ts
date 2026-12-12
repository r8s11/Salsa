import { describe, expect, it } from "vitest";
import { LANGUAGE_PAIRS, languageLinks, reciprocal } from "./languageAlternates";

const pair = { en: "/help/dancers", es: "/help/bailarines", complete: true };

describe("languageLinks", () => {
  it("gives reciprocal references and a self reference on both pages", () => {
    const en = languageLinks(pair.en, [pair])!;
    const es = languageLinks(pair.es, [pair])!;
    expect(en).toEqual([
      { hreflang: "en", href: "/help/dancers" },
      { hreflang: "es", href: "/help/bailarines" },
      { hreflang: "x-default", href: "/help/dancers" },
    ]);
    // Each page names itself and points back at the other.
    expect(es.find((link) => link.hreflang === "es")?.href).toBe(pair.es);
    expect(es.find((link) => link.hreflang === "en")?.href).toBe(pair.en);
    expect(en.find((link) => link.hreflang === "en")?.href).toBe(pair.en);
  });

  it("returns nothing for a page outside any pair", () => {
    expect(languageLinks("/help/djs", [pair])).toEqual([]);
  });

  it("refuses an incomplete translation", () => {
    expect(languageLinks(pair.en, [{ ...pair, complete: false }])).toEqual([]);
  });

  it("refuses a pair whose pages canonicalise elsewhere, or to each other", () => {
    const alias = (path: string) => (path === "/help/bailarines" ? "/help/primera-noche" : path);
    expect(languageLinks(pair.en, [pair], alias)).toEqual([]);
    expect(languageLinks(pair.en, [{ ...pair, es: pair.en }])).toEqual([]);
  });

  it("builds both directions only for eligible pairs", () => {
    const map = reciprocal([pair, { en: "/help/djs", es: "/help/djs-es", complete: false }]);
    expect([...map.keys()]).toEqual(["/help/dancers", "/help/bailarines"]);
    expect(map.size).toBe(2);
  });

  it("publishes no pair the repository cannot verify", () => {
    // The inventory is empty: no complete English/Spanish pair exists today.
    expect(LANGUAGE_PAIRS).toEqual([]);
    expect(reciprocal(LANGUAGE_PAIRS).size).toBe(0);
  });
});
