/**
 * Shared geographic resolution service (session 463).
 *
 * One entry point for every entity workflow (events, schools, venues,
 * organizers, instructors, artists, imports): location input in, canonical
 * city identity and metro association out. Pure logic: the importer helpers
 * are injected, so callers share the same rules without importing a repo,
 * Supabase or a provider.
 */

import {
  parseAddressLine,
  resolveAddress,
  type AddressValidation,
  type ResolvedAddress,
  validateResolvedAddress,
} from "./addressResolution";
import type { GeographicIdentityInput } from "./cityIdentity";
import { findCanonicalCity, type CityLookupEntry, type CityLookupResult } from "./cityLookup";
import type { MetroAssignment, MetroAssignmentRecord } from "./metroAssignment";
import { assignMetro, recordAutomaticAssignment, recordUnresolvedAssignment } from "./metroAssignment";

export type LocationInput = {
  /** Free-text line, e.g. "123 Broadway, New York, NY 10012, US". */
  addressLine?: string | null;
  street?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  coordinates?: { latitude: number; longitude: number } | null;
};

/** Anything a workflow does with the result; none can bypass the shared rules. */
export type GeographicResolution = {
  address: ResolvedAddress;
  validation: AddressValidation;
  /** Existing metro for this city, or why it did not match. */
  lookup: CityLookupResult;
  assignment: MetroAssignment;
  /** Persistable record for a matched metro or an unresolved city. */
  record: MetroAssignmentRecord;
  /** True when the input is usable; unresolved geography never blocks it. */
  usable: boolean;
};

export type GeographicResolutionDeps = {
  /** The registered metro catalog (from `fetchMetros` or a fixture). */
  catalog: ReadonlyArray<CityLookupEntry>;
  /** Catalog rows with coordinates, for the distance check. */
  metrosWithCoordinates?: ReadonlyArray<Pick<CityLookupEntry, "slug"> & { latitude: number | null; longitude: number | null }>;
  /** Timestamp injector so records stay deterministic in tests. */
  now?: () => string;
};

/** Split one line into structured fields when only text was given. */
function addressFromInput(input: LocationInput): ResolvedAddress {
  if (input.city || input.region || input.country || input.postalCode || input.street) {
    return resolveAddress(input);
  }
  return resolveAddress(input.addressLine ? parseAddressLine(input.addressLine) : {});
}

/**
 * Resolve location information once, for every workflow. The same function
 * serves a public submission, an admin edit, an import or a backfill: they
 * differ only in what they do with the result.
 */
export function resolveGeography(input: LocationInput, deps: GeographicResolutionDeps): GeographicResolution {
  const address = addressFromInput(input);
  const identity: GeographicIdentityInput | null = address.identity;
  const lookup: CityLookupResult = identity
    ? findCanonicalCity(identity, deps.catalog)
    : { status: "missing", canonical: { name: "", nameKey: "", regionCode: null, countryCode: null, identityKey: "||" } };
  const assignment: MetroAssignment = identity ? assignMetro(identity, deps.catalog) : { status: "unresolved", identity: { name: "", region: null, country: null } };

  const metro =
    assignment.status === "assigned"
      ? deps.metrosWithCoordinates?.find((entry) => entry.slug === assignment.metro.slug) ?? assignment.metro
      : null;
  const validation = validateResolvedAddress(
    address,
    metro && "latitude" in metro ? metro : null
  );

  const at = (deps.now ?? (() => new Date().toISOString()))();
  const record =
    assignment.status === "assigned" ? recordAutomaticAssignment(assignment.metro.slug, at) : recordUnresolvedAssignment(at);

  return {
    address,
    validation,
    lookup,
    assignment,
    record,
    // An unresolved or ambiguous city is still valid input: it is reviewed,
    // not rejected, and the entity keeps its own location.
    usable: Boolean(address.city),
  };
}
