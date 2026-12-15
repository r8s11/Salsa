/**
 * Automatic metro assignment (session 461).
 *
 * A city resolves to an existing metro through its canonical identity; a
 * metro is never created here. An unresolved city stays valid: it keeps its
 * own identity and is reported as unresolved so a reviewer can decide,
 * instead of being folded into a nearby metro by guesswork.
 */

import { canonicalCityIdentity, type GeographicIdentityInput } from "./cityIdentity";
import { findCanonicalCity, type CityLookupEntry } from "./cityLookup";

export type MetroAssignment =
  | { status: "assigned"; metro: CityLookupEntry; reason: "identity"; confidence: "exact" }
  | { status: "ambiguous"; candidates: CityLookupEntry[] }
  | { status: "unresolved"; identity: GeographicIdentityInput };

/**
 * Assign a city to an existing metro. Exact canonical identity only:
 * capitalization, diacritics and state/country name variants still match,
 * while Salem NH never resolves to Salem MA. Duplicate catalog rows are
 * ambiguous, never silently one of them.
 */
export function assignMetro(
  city: GeographicIdentityInput,
  catalog: ReadonlyArray<CityLookupEntry>
): MetroAssignment {
  const lookup = findCanonicalCity(city, catalog);
  if (lookup.status === "found") {
    return { status: "assigned", metro: lookup.match.city, reason: "identity", confidence: "exact" };
  }
  if (lookup.status === "ambiguous") {
    return { status: "ambiguous", candidates: lookup.matches.map((match) => match.city) };
  }
  const canonical = canonicalCityIdentity(city);
  return {
    status: "unresolved",
    identity: { name: canonical.name, region: canonical.regionCode, country: canonical.countryCode },
  };
}

/** How a stored assignment came about, so auto, manual and unresolved stay distinct. */
export type MetroAssignmentSource = "automatic" | "override" | "unresolved";

export type MetroAssignmentRecord = {
  /** Metro slug, or null while unresolved: the entity keeps its own location. */
  metroSlug: string | null;
  source: MetroAssignmentSource;
  /** 0–1; an exact identity match is 1, an unresolved record is 0. */
  confidence: number;
  /** Who corrected it, when it was an override. */
  overriddenBy: string | null;
  overriddenAt: string | null;
  /** Free-text reason an administrator gave for an override. */
  overrideReason: string | null;
  /** Short history, oldest first, so every change is auditable. */
  history: ReadonlyArray<{ source: MetroAssignmentSource; metroSlug: string | null; at: string; by: string | null }>;
};

export function recordAutomaticAssignment(metroSlug: string, at: string): MetroAssignmentRecord {
  const history = [{ source: "automatic" as const, metroSlug, at, by: null }];
  return { metroSlug, source: "automatic", confidence: 1, overriddenBy: null, overriddenAt: null, overrideReason: null, history };
}

export function recordUnresolvedAssignment(at: string): MetroAssignmentRecord {
  const history = [{ source: "unresolved" as const, metroSlug: null, at, by: null }];
  return { metroSlug: null, source: "unresolved", confidence: 0, overriddenBy: null, overriddenAt: null, overrideReason: null, history };
}

/**
 * Administrator correction. An override always wins over an automatic guess,
 * keeps the earlier history, and can also clear a wrong metro back to
 * unresolved (metroSlug null) without deleting the entity or its location.
 */
export function recordOverride(
  record: MetroAssignmentRecord,
  metroSlug: string | null,
  by: string,
  at: string,
  reason: string
): MetroAssignmentRecord {
  const source: MetroAssignmentSource = metroSlug ? "override" : "unresolved";
  return {
    metroSlug,
    source,
    confidence: metroSlug ? 1 : 0,
    overriddenBy: by,
    overriddenAt: at,
    overrideReason: reason,
    history: [...record.history, { source, metroSlug, at, by }],
  };
}

/** One-line audit label: who decided this assignment and how. */
export function assignmentAuditLabel(record: MetroAssignmentRecord): string {
  switch (record.source) {
    case "automatic":
      return `Automatic: ${record.metroSlug}`;
    case "override":
      return `Manual override by ${record.overriddenBy ?? "unknown"} on ${record.overriddenAt ?? "unknown date"}: ${record.metroSlug}${record.overrideReason ? ` (${record.overrideReason})` : ""}`;
    case "unresolved":
      return record.overriddenBy
        ? `Marked unresolved by ${record.overriddenBy} on ${record.overriddenAt ?? "unknown date"}${record.overrideReason ? ` (${record.overrideReason})` : ""}`
        : "Unresolved: awaiting review";
  }
}
