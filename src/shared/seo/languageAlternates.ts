// Language annotations (hreflang) for genuinely translated public pages.
//
// A pair is only annotated when both pages exist, are complete, and are
// translations of each other. An automatic translation, a partial page or a
// page that merely mentions Spanish is not a pair: a wrong hreflang tells a
// search engine to show the wrong language, which is worse than no annotation.
//
// Rules:
// - Reciprocal: if A points at B, B must point back at A. `reciprocal` builds
//   both directions from one pair and refuses a one-sided pair.
// - Self reference: every page also names itself, as the hreflang spec asks.
// - x-default: the English page is the default when no language matches.
// - Compatible canonical: each page keeps its own canonical; a pair with the
//   same canonical is one page, not two languages, and is rejected.

export type LanguagePair = {
  /** The English page path, e.g. "/help/dancers". */
  en: string;
  /** The Spanish page path, e.g. "/help/primera-noche". */
  es: string;
  /** True only when a person reviewed the translation as complete. */
  complete: boolean;
};

export type LanguageLink = { hreflang: string; href: string };

/**
 * The annotations for one page of a pair, or [] when the pair is not eligible.
 * `canonicalOf` maps a path to the canonical it serves, so an alias that
 * canonicalises elsewhere is rejected instead of annotated.
 */
export function languageLinks(
  path: string,
  pairs: LanguagePair[],
  canonicalOf: (path: string) => string = (p) => p
): LanguageLink[] {
  const pair = pairs.find((entry) => entry.complete && (entry.en === path || entry.es === path));
  if (!pair) return [];
  if (pair.en === pair.es) return [];
  // Both pages must be their own canonical, and different from each other.
  if (canonicalOf(pair.en) !== pair.en || canonicalOf(pair.es) !== pair.es) return [];
  return [
    { hreflang: "en", href: pair.en },
    { hreflang: "es", href: pair.es },
    { hreflang: "x-default", href: pair.en },
  ];
}

/**
 * Every annotation, both directions, for the eligible pairs. A pair that is
 * not complete contributes nothing, so a half-translated page is never
 * announced in another language.
 */
export function reciprocal(
  pairs: LanguagePair[],
  canonicalOf: (path: string) => string = (p) => p
): Map<string, LanguageLink[]> {
  const result = new Map<string, LanguageLink[]>();
  for (const pair of pairs) {
    if (!pair.complete) continue;
    const en = languageLinks(pair.en, pairs, canonicalOf);
    const es = languageLinks(pair.es, pairs, canonicalOf);
    if (en.length === 0 || es.length === 0) continue;
    result.set(pair.en, en);
    result.set(pair.es, es);
  }
  return result;
}

/**
 * The pairs the repository can verify today. An entry needs a complete
 * Spanish translation of the English page; none is recorded yet, and the list
 * is intentionally empty rather than guessed. `primera-noche` is Spanish
 * content with no English counterpart, so it is not a pair.
 */
export const LANGUAGE_PAIRS: LanguagePair[] = [];
