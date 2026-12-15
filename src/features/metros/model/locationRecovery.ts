/**
 * Recovery of unresolved locations (session 430).
 *
 * An address that cannot be resolved is never forced into a city or metro.
 * It is queued with what it had, what was missing, and the provider attempts
 * that failed, so a person (or a later retry) can finish the job:
 *
 *   - the original submitted address is preserved verbatim;
 *   - each unresolved field is named, not filled with a guess;
 *   - a member can correct the information, which is a new attempt;
 *   - an administrator can resolve it by choosing a real metro, with a reason;
 *   - a retry is only attempted when it can help (provider recovered, enough
 *     time passed), and every attempt is kept.
 *
 * Pure logic: persistence of the queue is a later wiring step.
 */

import type { GeocodeProviderAttempt } from "./geocoding";

export type LocationRecoveryField = "city" | "region" | "country" | "coordinates" | "metro";

export type LocationRecoveryAttempt = {
  at: string;
  /** Who tried: "system" for a retry, a user id for a correction, "admin" for a review. */
  by: string;
  outcome: "unresolved" | "resolved" | "corrected" | "declined";
  /** Filled fields after this attempt (never invented). */
  metroSlug: string | null;
  note: string | null;
};

export type LocationRecoveryRecord = {
  id: string;
  /** Which entity this location belongs to; stable internal ID. */
  entity: { kind: string; id: string };
  /** Exactly what was submitted, kept even after a correction. */
  submittedAddress: string;
  /** Current best-known structured parts; null means still unknown. */
  parts: { city: string | null; region: string | null; country: string | null };
  /** What is missing or ambiguous, so the queue can be filtered. */
  unresolvedFields: LocationRecoveryField[];
  status: "open" | "resolved" | "declined";
  metroSlug: string | null;
  /** Why the last attempt did not resolve, in the provider's own words. */
  providerAttempts: GeocodeProviderAttempt[];
  attempts: LocationRecoveryAttempt[];
  createdAt: string;
  updatedAt: string;
};

/** Fields still unknown, derived from the parts and the assignment. */
export function unresolvedFieldsFor(parts: LocationRecoveryRecord["parts"], metroSlug: string | null): LocationRecoveryField[] {
  const fields: LocationRecoveryField[] = [];
  if (!parts.city) fields.push("city");
  if (!parts.region) fields.push("region");
  if (!parts.country) fields.push("country");
  if (!metroSlug) fields.push("metro");
  return fields;
}

/**
 * Queue an address that could not be resolved. The original text is kept; no
 * city or metro is assigned.
 */
export function openRecovery(
  input: {
    id: string;
    entity: { kind: string; id: string };
    submittedAddress: string;
    parts?: Partial<LocationRecoveryRecord["parts"]>;
    providerAttempts?: GeocodeProviderAttempt[];
  },
  at: string
): LocationRecoveryRecord {
  const parts = { city: input.parts?.city ?? null, region: input.parts?.region ?? null, country: input.parts?.country ?? null };
  return {
    id: input.id,
    entity: input.entity,
    submittedAddress: input.submittedAddress,
    parts,
    unresolvedFields: unresolvedFieldsFor(parts, null),
    status: "open",
    metroSlug: null,
    providerAttempts: input.providerAttempts ?? [],
    attempts: [{ at, by: "system", outcome: "unresolved", metroSlug: null, note: "No provider returned a usable location." }],
    createdAt: at,
    updatedAt: at,
  };
}

/**
 * A member's correction: only the fields they supply change; anything they
 * leave blank stays unknown rather than being filled from the old guess.
 * The submitted address is preserved.
 */
export function correctRecovery(
  record: LocationRecoveryRecord,
  correction: { city?: string | null; region?: string | null; country?: string | null; by: string },
  at: string,
  metroSlug: string | null = null
): LocationRecoveryRecord {
  if (record.status !== "open") throw new Error("Only an open location can be corrected");
  const parts = {
    city: correction.city ?? record.parts.city,
    region: correction.region ?? record.parts.region,
    country: correction.country ?? record.parts.country,
  };
  return {
    ...record,
    parts,
    unresolvedFields: unresolvedFieldsFor(parts, metroSlug),
    metroSlug,
    attempts: [...record.attempts, { at, by: correction.by, outcome: "corrected", metroSlug, note: null }],
    updatedAt: at,
  };
}

/**
 * An administrator resolves the queue by naming an existing metro and a
 * reason, or declines it. No metro is invented: the caller passes one from the
 * catalog.
 */
export function reviewRecovery(
  record: LocationRecoveryRecord,
  decision: { action: "resolve"; metroSlug: string; reason: string; by: string } | { action: "decline"; reason: string; by: string },
  at: string
): LocationRecoveryRecord {
  if (record.status !== "open") throw new Error("Only an open location can be reviewed");
  if (decision.reason.trim() === "") throw new Error("A reason is required");
  if (decision.action === "resolve" && decision.metroSlug.trim() === "") throw new Error("A metro is required to resolve");
  const resolved = decision.action === "resolve";
  return {
    ...record,
    status: resolved ? "resolved" : "declined",
    metroSlug: resolved ? decision.metroSlug : null,
    unresolvedFields: resolved ? [] : record.unresolvedFields,
    attempts: [
      ...record.attempts,
      {
        at,
        by: decision.by,
        outcome: resolved ? "resolved" : "declined",
        metroSlug: resolved ? decision.metroSlug : null,
        note: decision.reason,
      },
    ],
    updatedAt: at,
  };
}

export type RetryReason = "provider-recovered" | "too-soon" | "nothing-new" | "closed";

/**
 * Whether to retry resolution. A retry only helps when the queue item is open,
 * enough time has passed, and something changed (a provider that failed is
 * now believed available, or the address was corrected since the last try).
 */
export function retryReason(
  record: LocationRecoveryRecord,
  context: { now: string; minIntervalMs?: number; providerAvailable?: boolean }
): RetryReason {
  if (record.status !== "open") return "closed";
  const last = record.attempts[record.attempts.length - 1];
  const elapsed = Date.parse(context.now) - Date.parse(last?.at ?? record.createdAt);
  if ((context.minIntervalMs ?? 24 * 60 * 60 * 1000) > elapsed) return "too-soon";
  if (last?.outcome === "corrected") return "provider-recovered";
  if (context.providerAvailable) return "provider-recovered";
  return "nothing-new";
}

/** Open items that need a person, oldest first: the admin queue. */
export function recoveryQueue(records: ReadonlyArray<LocationRecoveryRecord>): LocationRecoveryRecord[] {
  return records
    .filter((record) => record.status === "open")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
