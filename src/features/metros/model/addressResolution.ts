/**
 * Address resolution contract (session 458).
 *
 * Parses a free-form address into structured geographic information and
 * normalizes provider responses into SalsaSegura's internal format. Pure
 * logic only: provider calls live in the geocoding adapter (session 428) and
 * edge functions.
 */

import {
  canonicalCityIdentity,
  isKnownUsRegion,
  normalizeCountryCode,
  normalizeRegionCode,
  type GeographicIdentityInput,
} from "./cityIdentity";
import { distanceKm, type Metro } from "./metro";

export type ResolvedCoordinates = {
  latitude: number;
  longitude: number;
};

export type ResolvedAddress = {
  /** Street line(s), kept as typed; not normalized into a delivery standard. */
  street: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  country: string | null;
  coordinates: ResolvedCoordinates | null;
  /** Normalized municipality identity when city is present. */
  identity: GeographicIdentityInput | null;
};

const US_POSTAL = /^\d{5}(?:-\d{4})?$/;

/** True when a segment names or abbreviates a known US state/region. */
function isRegionSegment(value: string): boolean {
  const code = normalizeRegionCode(value);
  return code !== null && isKnownUsRegion(code);
}

/** Trim, collapse whitespace, drop empty segments. */
function clean(part: string | undefined | null): string | null {
  if (part == null) return null;
  const text = part.replace(/\s+/g, " ").trim();
  return text.length > 0 ? text : null;
}

/**
 * Parse "Street, City, Region Postal, Country" style input without inventing
 * fields. Missing segments stay null; the region/postal segment is split only
 * when it matches a recognizable pattern.
 */
export function parseAddressLine(input: string): Omit<ResolvedAddress, "coordinates" | "identity"> {
  const parts = input
    .split(",")
    .map((part) => clean(part))
    .filter((part): part is string => part !== null);

  if (parts.length === 0) {
    return { street: null, city: null, region: null, postalCode: null, country: null };
  }
  if (parts.length === 1) {
    return { street: parts[0], city: null, region: null, postalCode: null, country: null };
  }

  let country: string | null = null;
  let postalCode: string | null = null;
  let region: string | null = null;

  const rest = [...parts];
  const street = rest.shift() ?? null;
  const city = rest.shift() ?? null;

  // Remaining segments, in order: region (+postal), postal, country.
  // A segment only becomes a region when it names a known US region, so a
  // trailing country name is never mistaken for one.
  for (const segment of rest) {
    if (US_POSTAL.test(segment)) {
      postalCode = segment;
      continue;
    }
    const regionPostal = segment.match(/^(.+?)\s+(\d{5}(?:-\d{4})?)$/);
    if (regionPostal) {
      region = regionPostal[1];
      postalCode = regionPostal[2];
      continue;
    }
    if (region === null && isRegionSegment(segment)) {
      region = segment;
      continue;
    }
    if (country === null) {
      country = segment;
      continue;
    }
    if (region === null) region = segment;
  }

  return { street, city, region, postalCode, country };
}

function validCoordinates(value: ResolvedCoordinates | null | undefined): ResolvedCoordinates | null {
  if (!value) return null;
  const { latitude, longitude } = value;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

/** Attach normalized municipality identity to a parsed/structured address. */
export function resolveAddress(input: {
  street?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  coordinates?: ResolvedCoordinates | null;
}): ResolvedAddress {
  const city = clean(input.city);
  const identity = city ? canonicalCityIdentity({ name: city, region: input.region, country: input.country }) : null;
  return {
    street: clean(input.street),
    city,
    region: clean(input.region),
    postalCode: clean(input.postalCode),
    country: clean(input.country),
    coordinates: validCoordinates(input.coordinates),
    identity: identity
      ? { name: identity.name, region: identity.regionCode, country: identity.countryCode }
      : null,
  };
}

/** Convenience: parse a single line, then normalize it. */
export function resolveAddressLine(input: string): ResolvedAddress {
  const parsed = parseAddressLine(input);
  return resolveAddress(parsed);
}

/** A flagged problem, never a guessed value. */
export type AddressIssue =
  | { code: "missing-city"; message: string }
  | { code: "missing-region"; message: string }
  | { code: "missing-country"; message: string }
  | { code: "unknown-region"; message: string; region: string }
  | { code: "invalid-coordinates"; message: string }
  | { code: "coordinates-far-from-city"; message: string; distanceKm: number };

export type AddressValidation = {
  /** True only when every check passes: nothing invalid is silently assigned. */
  valid: boolean;
  issues: AddressIssue[];
};

/** Coordinates farther than this from the city's metro centroid are flagged. */
export const COORDINATE_CITY_MAX_KM = 150;

/**
 * Validate a resolved address and the metro it would map to. A coordinate that
 * is missing is fine; one that is present but out of range, or far from the
 * matched metro's known position, is an issue rather than a silent assignment.
 */
export function validateResolvedAddress(
  address: ResolvedAddress,
  metro?: Pick<Metro, "slug" | "latitude" | "longitude"> | null
): AddressValidation {
  const issues: AddressIssue[] = [];
  if (!address.city) issues.push({ code: "missing-city", message: "A city is required to place this address." });
  if (!address.region) issues.push({ code: "missing-region", message: "A region/state is required to place this address." });
  if (!address.country) issues.push({ code: "missing-country", message: "A country is required to place this address." });

  const regionCode = normalizeRegionCode(address.region);
  if (address.region && address.country && normalizeCountryCode(address.country) === "us" && !isKnownUsRegion(regionCode ?? "")) {
    issues.push({ code: "unknown-region", region: address.region, message: `"${address.region}" is not a known US state or territory.` });
  }

  if (address.coordinates) {
    if (!validCoordinates(address.coordinates)) {
      issues.push({ code: "invalid-coordinates", message: "Coordinates are outside the valid range." });
    } else if (metro?.latitude != null && metro.longitude != null) {
      const distance = distanceKm(address.coordinates, { latitude: metro.latitude, longitude: metro.longitude });
      if (distance > COORDINATE_CITY_MAX_KM) {
        issues.push({
          code: "coordinates-far-from-city",
          distanceKm: Math.round(distance),
          message: `Coordinates are ${Math.round(distance)} km from ${metro.slug}, farther than ${COORDINATE_CITY_MAX_KM} km.`,
        });
      }
    }
  }

  return { valid: issues.length === 0, issues };
}
