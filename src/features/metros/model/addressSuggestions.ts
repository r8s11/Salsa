/**
 * Address autocomplete suggestions (session 429).
 *
 * Turns what the visitor has typed plus the registered metro catalog into a
 * ranked suggestion list. The same function serves school, venue and event
 * forms, because the rules are geographic, not form-specific:
 *
 *   - a suggestion always carries the components it can show (city, region,
 *     country), so two places with one name are distinguishable;
 *   - selecting one returns the structured fields a form fills, including the
 *     resolved metro, instead of the visitor retyping every part;
 *   - the visitor can still edit every field afterwards, so a wrong
 *     suggestion is corrected rather than forced.
 *
 * Pure logic: the catalog is passed in (from `useMetros`), and no provider is
 * called while typing. Debouncing and the combobox live in the component.
 */

import { canonicalCityIdentity, normalizeCityName } from "./cityIdentity";
import type { CityLookupEntry } from "./cityLookup";
import { assignMetro } from "./metroAssignment";

export type AddressSuggestion = {
  /** Stable key for list rendering and aria-activedescendant. */
  id: string;
  /** What the visitor sees in the list: "New York, NY · New York City metro". */
  label: string;
  /** Second line, when a region or metro helps tell places apart. */
  detail: string | null;
  /** Structured fields to fill on selection. */
  value: {
    city: string;
    region: string | null;
    country: string | null;
    metroSlug: string | null;
  };
  /** 0–1 ranking score; higher is a better match for the typed text. */
  score: number;
};

export type SuggestOptions = {
  /** More than this many results are dropped from the tail. */
  limit?: number;
  /** The visitor's current metro, ranked first when scores tie. */
  preferredMetro?: string | null;
};

const DEFAULT_LIMIT = 6;

/**
 * Score one catalog entry against the typed text.
 *
 * - exact normalized city name: 1
 * - city name starts with the text: 0.9 (minus a small penalty per extra char)
 * - a word in the city name starts with the text: 0.7
 * - the region name/code or metro slug starts with it: 0.5
 * - otherwise 0 (not suggested)
 */
function scoreEntry(query: string, entry: CityLookupEntry): number {
  const name = normalizeCityName(entry.name);
  if (!query) return 0.4;
  if (name === query) return 1;
  if (name.startsWith(query)) return Math.max(0.8, 0.9 - (name.length - query.length) * 0.01);
  if (name.split(" ").some((word) => word.startsWith(query))) return 0.7;
  if (normalizeCityName(entry.stateRegion ?? "").startsWith(query)) return 0.5;
  if (entry.slug.startsWith(query)) return 0.5;
  return 0;
}

/**
 * Suggestions for the typed text. Results are de-duplicated by canonical
 * identity (a catalog with two spellings of one city suggests it once),
 * ranked by score then name, and bounded.
 */
export function suggestAddresses(
  input: string,
  catalog: ReadonlyArray<CityLookupEntry>,
  options: SuggestOptions = {}
): AddressSuggestion[] {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const query = normalizeCityName(input);
  const seen = new Set<string>();
  const suggestions: AddressSuggestion[] = [];

  for (const entry of catalog) {
    const score = scoreEntry(query, entry);
    if (score === 0) continue;
    const identity = canonicalCityIdentity({ name: entry.name, region: entry.stateRegion, country: entry.countryCode });
    if (seen.has(identity.identityKey)) continue;
    seen.add(identity.identityKey);

    const assignment = assignMetro({ name: entry.name, region: entry.stateRegion, country: entry.countryCode }, catalog);
    const metroSlug = assignment.status === "assigned" ? assignment.metro.slug : null;
    const region = identity.regionCode;
    const country = identity.countryCode;

    suggestions.push({
      id: `${entry.slug}`,
      label: [identity.name, region].filter(Boolean).join(", "),
      detail: metroSlug && metroSlug !== entry.slug ? `${entry.name} metro` : null,
      value: { city: identity.name, region, country, metroSlug },
      score:
        score +
        (options.preferredMetro && options.preferredMetro === metroSlug ? 0.05 : 0),
    });
  }

  return suggestions
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label) || a.id.localeCompare(b.id))
    .slice(0, limit);
}

/**
 * Structured geographic information for a selected suggestion, ready for a
 * form's fields. The visitor can edit any of it, so nothing is marked locked.
 */
export function locationFromSuggestion(suggestion: AddressSuggestion): {
  city: string;
  region: string | null;
  country: string | null;
  metroSlug: string | null;
  identityKey: string;
} {
  const { city, region, country, metroSlug } = suggestion.value;
  return {
    city,
    region,
    country,
    metroSlug,
    identityKey: canonicalCityIdentity({ name: city, region, country }).identityKey,
  };
}
