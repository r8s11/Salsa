/**
 * External geographic references (session 431).
 *
 * A provider's place ID helps match a repeated address to an existing city
 * record, but it is never the identity of a SalsaSegura entity. This module
 * keeps a separate reference index:
 *
 *   - the canonical identity tuple stays the primary key for matching;
 *   - provider IDs are reconciliation hints, stored per provider;
 *   - a changed or deprecated provider ID is re-pointed, not trusted blindly;
 *   - two provider responses for one place never create two cities.
 */

import { canonicalCityIdentity, type GeographicIdentityInput } from "./cityIdentity";

/** One provider identifier seen for a place. */
export type ExternalReference = {
  /** "nominatim", "photon", "google", ... Lowercase. */
  provider: string;
  /** OSM type + id, a place ID, or any provider-native identifier. */
  externalId: string;
  /** When this identifier was last confirmed to mean the place. */
  verifiedAt: string;
  /** A provider ID that replaced this one (deprecation), if any. */
  supersededBy?: string | null;
};

export type GeographicReferenceRecord = {
  /** SalsaSegura's own stable identity, never a provider value. */
  identity: GeographicIdentityInput;
  identityKey: string;
  references: ExternalReference[];
};

export type ReferenceMatch =
  | { status: "matched"; record: GeographicReferenceRecord; provider: string }
  | { status: "missing" };

/**
 * Find the record a provider ID currently points at. A superseded ID follows
 * its replacement chain (bounded, so a bad cycle cannot hang), and the record
 * must still carry the final ID: a stale reference is a miss, not a guess.
 */
export function matchExternalReference(
  provider: string,
  externalId: string,
  records: ReadonlyArray<GeographicReferenceRecord>,
  maxHops = 8
): ReferenceMatch {
  let current = externalId;
  for (let hop = 0; hop < maxHops; hop += 1) {
    const record = records.find((entry) =>
      entry.references.some((ref) => ref.provider === provider && ref.externalId === current)
    );
    if (!record) return { status: "missing" };
    const reference = record.references.find((ref) => ref.provider === provider && ref.externalId === current);
    if (reference?.supersededBy) {
      current = reference.supersededBy;
      continue;
    }
    return { status: "matched", record, provider };
  }
  return { status: "missing" };
}

/**
 * Record a provider reference for a place, keyed by canonical identity so two
 * provider responses for one place land on one record.
 *
 * - An existing record for the identity gains the reference (deduplicated).
 * - If another record already holds this provider ID, it is the same place
 *   under a different spelling: the reference moves to the identity record
 *   and the provider ID is marked superseded there instead of creating a
 *   duplicate city.
 */
export function recordExternalReference(
  records: ReadonlyArray<GeographicReferenceRecord>,
  identity: GeographicIdentityInput,
  reference: Omit<ExternalReference, "supersededBy">
): GeographicReferenceRecord[] {
  const canonical = canonicalCityIdentity(identity);
  const identityKey = canonical.identityKey;
  const byProvider = records.find((entry) =>
    entry.references.some((ref) => ref.provider === reference.provider && ref.externalId === reference.externalId)
  );

  const next = records.map((entry) => ({ ...entry, references: [...entry.references] }));

  // Keep the identity record: reuse it or append one.
  let target = next.find((entry) => entry.identityKey === identityKey);
  if (!target) {
    target = {
      identity: { name: canonical.name, region: canonical.regionCode, country: canonical.countryCode },
      identityKey,
      references: [],
    };
    next.push(target);
  }

  if (byProvider && byProvider.identityKey !== identityKey) {
    // The same provider ID under another spelling: drop it there (a duplicate
    // city would otherwise be created) and keep a superseded trail.
    const other = next.find((entry) => entry.identityKey === byProvider.identityKey);
    if (other) {
      other.references = other.references.filter(
        (ref) => !(ref.provider === reference.provider && ref.externalId === reference.externalId)
      );
      other.references.push({
        ...reference,
        supersededBy: null,
      });
    }
  }

  const already = target.references.find(
    (ref) => ref.provider === reference.provider && ref.externalId === reference.externalId
  );
  if (already) {
    already.verifiedAt = reference.verifiedAt;
    already.supersededBy = null;
  } else {
    target.references.push({ ...reference, supersededBy: null });
  }
  return next;
}

/**
 * Mark a provider ID as replaced by a new one on the same record. The old ID
 * stays for lookups by its historical value, but resolves to the new one.
 */
export function supersedeExternalReference(
  records: ReadonlyArray<GeographicReferenceRecord>,
  provider: string,
  oldId: string,
  newId: string
): GeographicReferenceRecord[] {
  return records.map((entry) => ({
    ...entry,
    references: entry.references.map((ref) => {
      if (ref.provider !== provider || ref.externalId !== oldId) return ref;
      return { ...ref, supersededBy: newId };
    }),
  }));
}
