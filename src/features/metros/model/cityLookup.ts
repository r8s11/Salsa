import { canonicalCityIdentity, type CanonicalGeographicIdentity, type GeographicIdentityInput } from "./cityIdentity";
import type { Metro } from "./metro";

/** The fields used to match a canonical city against the registered metro catalog. */
export type CityLookupEntry = Pick<Metro, "slug" | "name" | "stateRegion" | "countryCode">;

export type CityLookupMatch = {
  canonical: CanonicalGeographicIdentity;
  city: CityLookupEntry;
};

export type CityLookupResult =
  | { status: "found"; match: CityLookupMatch }
  | { status: "ambiguous"; matches: CityLookupMatch[] }
  | { status: "missing"; canonical: CanonicalGeographicIdentity };

/** Canonical identity key for an existing catalog row. */
export function cityLookupKey(city: Pick<CityLookupEntry, "name" | "stateRegion" | "countryCode">): string {
  return canonicalCityIdentity({
    name: city.name,
    region: city.stateRegion,
    country: city.countryCode,
  }).identityKey;
}

/**
 * Find a registered city by its canonical identity tuple. A non-missing result
 * tells a caller to reuse that city instead of creating a duplicate. Duplicate
 * catalog rows are reported as ambiguous rather than silently choosing one.
 */
export function findCanonicalCity(
  input: GeographicIdentityInput,
  catalog: ReadonlyArray<CityLookupEntry>
): CityLookupResult {
  const canonical = canonicalCityIdentity(input);
  const matches = catalog
    .filter((city) => cityLookupKey(city) === canonical.identityKey)
    .map((city) => ({ canonical, city }));
  if (matches.length === 1) return { status: "found", match: matches[0] };
  if (matches.length > 1) return { status: "ambiguous", matches };
  return { status: "missing", canonical };
}

/** Identity keys that appear more than once in a catalog. */
export function duplicateCityIdentityKeys(catalog: ReadonlyArray<CityLookupEntry>): string[] {
  const counts = new Map<string, number>();
  for (const city of catalog) {
    const key = cityLookupKey(city);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();
}
