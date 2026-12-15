/**
 * Geographic suggestions for platform search (session 439).
 *
 * A search box that only knows entity names misses "salsa in Brooklyn" or
 * "bachata Boston". This module reads the geographic part of a query and
 * turns it into suggestions that say which thing they are:
 *
 *   - a city (a specific place: "Brooklyn, NY")
 *   - a metro (the surrounding region: "New York City metro")
 *
 * The distinction is explicit, because Brooklyn is a city-level place inside
 * the NYC metro. Suggested locations then filter the entity search (an
 * entity-type filter may be combined), and results are de-duplicated by
 * identity so an entity listed under both a city and its metro appears once.
 *
 * Pure logic over the passed catalog (from `useMetros`); no provider call.
 */

import { canonicalCityIdentity, normalizeCityName, normalizeRegionCode } from "../../metros/model/cityIdentity";
import type { CityLookupEntry } from "../../metros/model/cityLookup";

export type LocationSuggestionKind = "city" | "metro" | "borough";

export type LocationSuggestion = {
  id: string;
  kind: LocationSuggestionKind;
  /** What the visitor sees: "Brooklyn, NY" or "New York City metro". */
  label: string;
  /** The metro slug used to filter content. */
  metroSlug: string;
  /** The city-level place, when the suggestion came from one. */
  city: string | null;
  region: string | null;
  /** 0–1 relevance to the typed text. */
  score: number;
};

/** A borough is a city-level place inside its metro, shown with the metro name. */
const BOROUGHS: Record<string, string> = {
  manhattan: "new-york-city",
  brooklyn: "new-york-city",
  queens: "new-york-city",
  bronx: "new-york-city",
  "staten-island": "new-york-city",
};

/**
 * Suggestions for the typed text, at most one per kind and slug. A city
 * suggestion and a metro suggestion for the same place are both offered when
 * they mean different things (Brooklyn, then the NYC metro).
 */
export function suggestLocations(
  input: string,
  catalog: ReadonlyArray<CityLookupEntry>,
  options: { limit?: number } = {}
): LocationSuggestion[] {
  const query = normalizeCityName(input);
  if (!query) return [];
  // "Massachusetts" and "MA" name the same region.
  const queryRegion = normalizeRegionCode(query);
  const limit = options.limit ?? 6;
  const out: LocationSuggestion[] = [];
  const seen = new Set<string>();

  const push = (suggestion: LocationSuggestion) => {
    const key = `${suggestion.kind}:${suggestion.metroSlug}:${suggestion.city ?? ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(suggestion);
  };

  // A borough matches by name and belongs to its metro.
  const borough = Object.keys(BOROUGHS).find((slug) => normalizeCityName(slug).startsWith(query) || query.startsWith(normalizeCityName(slug)));
  if (borough) {
    const metroSlug = BOROUGHS[borough];
    const metro = catalog.find((entry) => entry.slug === metroSlug);
    push({
      id: `borough:${borough}`,
      kind: "borough",
      label: `${borough.replace(/(^|-)(\w)/g, (_, __, letter) => ` ${letter.toUpperCase()}`).trim()}, ${metro?.stateRegion ?? "NY"}`,
      metroSlug,
      city: borough,
      region: metro?.stateRegion ?? null,
      score: 0.95,
    });
  }

  for (const entry of catalog) {
    const name = normalizeCityName(entry.name);
    const region = normalizeCityName(entry.stateRegion ?? "");
    const identity = canonicalCityIdentity({ name: entry.name, region: entry.stateRegion, country: entry.countryCode });
    let score = 0;
    if (name === query) score = 1;
    else if (name.startsWith(query)) score = 0.9;
    else if (name.split(" ").some((word) => word.startsWith(query))) score = 0.7;
    else if (region === query || region.startsWith(query) || normalizeRegionCode(region) === queryRegion) score = 0.6;
    else if (entry.slug.startsWith(query.replace(/\s+/g, "-"))) score = 0.55;
    if (score === 0) continue;

    // The city itself: a specific place.
    push({
      id: `city:${entry.slug}`,
      kind: "city",
      label: [identity.name, identity.regionCode].filter(Boolean).join(", "),
      metroSlug: entry.slug,
      city: entry.name,
      region: identity.regionCode,
      score,
    });
    // The metro around it: a broader region, clearly labelled as one.
    push({
      id: `metro:${entry.slug}`,
      kind: "metro",
      label: `${entry.name} metro`,
      metroSlug: entry.slug,
      city: null,
      region: identity.regionCode,
      score: score - 0.05,
    });
  }

  return out
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label) || a.kind.localeCompare(b.kind))
    .slice(0, limit);
}

/**
 * De-duplicate entity results that come from several location filters (a city
 * and its metro overlapping), keeping the first occurrence. Matches on the
 * entity's own stable id, never on a location.
 */
export function dedupeEntities<T extends { id: string }>(groups: ReadonlyArray<ReadonlyArray<T>>): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const group of groups) {
    for (const entity of group) {
      if (seen.has(entity.id)) continue;
      seen.add(entity.id);
      out.push(entity);
    }
  }
  return out;
}

/**
 * Parse the location and the entity type out of a search query, so "schools
 * in Brooklyn" narrows both. Unknown words stay in the text for the name
 * search; nothing is dropped silently.
 */
export function parseSearchQuery(
  input: string,
  kinds: ReadonlyArray<string>
): { text: string; kind: string | null; location: string | null } {
  const words = input.trim().split(/\s+/);
  let kind: string | null = null;
  const rest: string[] = [];
  for (const word of words) {
    const normalized = word.toLowerCase().replace(/[^a-z]/g, "");
    const singular = normalized.endsWith("s") ? normalized.slice(0, -1) : normalized;
    const match = kinds.find((candidate) => candidate === normalized || candidate === singular);
    if (match && kind === null) {
      kind = match;
      continue;
    }
    rest.push(word);
  }
  const text = rest
    .join(" ")
    .replace(/^(?:in|at|near)\s+/i, "")
    .replace(/\s+(?:in|at|near)\s*$/i, "")
    .trim();
  return { text, kind, location: text || null };
}
