/**
 * Overlapping geographic discovery regions (session 435).
 *
 * A city can be discoverable from more than one region: a New Jersey town
 * appears under the NYC metro for discovery, while its official metro might
 * be something else; a border town belongs to two commuter sheds. This module
 * keeps those concepts apart:
 *
 *   - official membership: a city's primary metro (one, or none);
 *   - discovery membership: every region a visitor could reasonably find the
 *     city through, each with a justification and an optional radius;
 *   - canonical identity: never changes because of discovery. A city is one
 *     record; overlapping regions are relationships around it.
 *
 * Results for overlapping regions are de-duplicated by canonical identity, so
 * an event or entity listed in two regions appears once.
 */

import { canonicalCityIdentity, type GeographicIdentityInput } from "./cityIdentity";
import type { BoundaryCoordinates } from "./metroBoundaries";
import { distanceKm } from "./metro";

export type DiscoveryRegionSource = "official" | "adjacent" | "commuter" | "curated" | "event-inventory";

export type DiscoveryRegionMembership = {
  regionSlug: string;
  source: DiscoveryRegionSource;
  /** Why this city belongs to this region; shown to an administrator. */
  justification: string;
  /** Optional reach from the region's centre, in km. */
  radiusKm?: number | null;
};

export type CityRegionMembership = {
  identity: GeographicIdentityInput;
  /** The official metro, if any: at most one. */
  primaryMetro: string | null;
  coordinates: BoundaryCoordinates | null;
  regions: DiscoveryRegionMembership[];
};

/** A region as discovery knows it: a centre that may be reached. */
export type DiscoveryRegion = {
  slug: string;
  center: BoundaryCoordinates | null;
};

/**
 * Add a discovery region to a city, refusing a silent duplication and never
 * changing its canonical identity. Returns a new membership list.
 */
export function addDiscoveryRegion(
  city: CityRegionMembership,
  membership: DiscoveryRegionMembership
): CityRegionMembership {
  if (membership.justification.trim() === "") {
    throw new Error("A discovery region needs a justification");
  }
  if (city.regions.some((entry) => entry.regionSlug === membership.regionSlug)) {
    throw new Error(`Already discoverable from ${membership.regionSlug}`);
  }
  return { ...city, regions: [...city.regions, membership] };
}

/**
 * Remove a discovery region. The primary/official metro is not touched by
 * this: discovery membership never owns identity.
 */
export function removeDiscoveryRegion(city: CityRegionMembership, regionSlug: string): CityRegionMembership {
  return { ...city, regions: city.regions.filter((entry) => entry.regionSlug !== regionSlug) };
}

/** Set the one official metro, independently of the discovery regions. */
export function setPrimaryMetro(city: CityRegionMembership, metroSlug: string | null): CityRegionMembership {
  return { ...city, primaryMetro: metroSlug };
}

/**
 * Regions a city should be discoverable from, derived from its position when
 * no curated list exists: its official metro, every region within its reach
 * (radius or the region's default), and nothing else. Curated memberships are
 * kept.
 */
export function discoveryRegionsFor(
  city: CityRegionMembership,
  regions: ReadonlyArray<DiscoveryRegion>,
  options: { defaultRadiusKm?: number } = {}
): DiscoveryRegionMembership[] {
  const existing = new Map(city.regions.map((entry) => [entry.regionSlug, entry]));
  const derived: DiscoveryRegionMembership[] = [];

  if (city.primaryMetro) {
    derived.push(existing.get(city.primaryMetro) ?? {
      regionSlug: city.primaryMetro,
      source: "official",
      justification: "Official metro membership",
    });
  }

  if (city.coordinates) {
    for (const region of [...regions].sort((a, b) => a.slug.localeCompare(b.slug))) {
      if (!region.center || region.slug === city.primaryMetro) continue;
      const curated = existing.get(region.slug);
      const radius = curated?.radiusKm ?? options.defaultRadiusKm ?? 50;
      const distance = distanceKm(city.coordinates, region.center);
      if (distance <= radius) {
        derived.push(curated ?? {
          regionSlug: region.slug,
          source: "commuter",
          justification: `${Math.round(distance)} km from the region centre`,
          radiusKm: radius,
        });
      }
    }
  }

  // Curated entries that the derivation did not reproduce are kept.
  for (const entry of city.regions) {
    if (!derived.some((item) => item.regionSlug === entry.regionSlug)) derived.push(entry);
  }
  return derived;
}

/**
 * Filter entities by region, de-duplicated: an entity matching several
 * selected regions appears once, by canonical identity (or id when it has no
 * location identity).
 */
export function dedupeRegionResults<T extends { id: string; identity?: GeographicIdentityInput | null }>(
  results: ReadonlyArray<{ regionSlug: string; items: T[] }>,
  selectedRegions: ReadonlyArray<string>
): T[] {
  const wanted = new Set(selectedRegions);
  const seen = new Set<string>();
  const output: T[] = [];
  for (const group of results) {
    if (!wanted.has(group.regionSlug)) continue;
    for (const item of group.items) {
      const key = item.identity
        ? `identity:${canonicalCityIdentity(item.identity).identityKey}`
        : `id:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      output.push(item);
    }
  }
  return output;
}

/**
 * Membership is consistent when: a primary metro is one of the regions or is
 * absent, no region repeats, and every membership has a justification.
 */
export function membershipIssues(city: CityRegionMembership): string[] {
  const issues: string[] = [];
  const slugs = city.regions.map((entry) => entry.regionSlug);
  if (new Set(slugs).size !== slugs.length) issues.push("Duplicate discovery region");
  if (city.primaryMetro && !slugs.includes(city.primaryMetro)) {
    issues.push("The official metro is not one of the discovery regions");
  }
  for (const entry of city.regions) {
    if (entry.justification.trim() === "") issues.push(`Region ${entry.regionSlug} has no justification`);
  }
  return issues;
}
