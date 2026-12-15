/**
 * Versioned geographic boundaries (session 433).
 *
 * A metro's discovery area is not a permanent fact: boundary datasets are
 * revised, and a city can fall inside a different metro after an update. This
 * module keeps boundaries as versioned data and makes a reassignment an
 * explicit, reviewable decision:
 *
 *   - each boundary set names its authoritative source, version and date;
 *   - a city's current metro is historical information: an update never moves
 *     it silently;
 *   - an update reports which cities it would affect, and each one is either
 *     accepted (with a reason and reviewer) or declined.
 *
 * Pure logic: a boundary dataset (GeoJSON-like rings) is supplied by a later
 * import; nothing here fetches or stores one.
 */

import type { GeographicIdentityInput } from "./cityIdentity";
import { canonicalCityIdentity } from "./cityIdentity";

export type BoundaryCoordinates = { latitude: number; longitude: number };

/** One polygon ring: [lng, lat] pairs, as GeoJSON orders them. */
export type BoundaryRing = ReadonlyArray<readonly [number, number]>;

export type MetroBoundary = {
  /** Metro slug this boundary describes. */
  metroSlug: string;
  /** One or more rings; the first is the outline, later ones are holes. */
  rings: ReadonlyArray<BoundaryRing>;
};

export type BoundaryDataset = {
  /** Where it came from, e.g. "Census TIGER/Line CBSA". */
  source: string;
  /** Dataset release or commit, e.g. "2025" or a git SHA. */
  version: string;
  /** ISO date the source was published or downloaded. */
  publishedAt: string;
  /** Retrieved timestamp, so a re-run is reproducible. */
  retrievedAt: string;
  boundaries: ReadonlyArray<MetroBoundary>;
};

export type CityPosition = {
  identity: GeographicIdentityInput;
  /** Current metro assignment, which may be null while unresolved. */
  metroSlug: string | null;
  coordinates: BoundaryCoordinates;
};

export type AffectedCity = {
  identity: GeographicIdentityInput;
  previousMetro: string | null;
  proposedMetro: string | null;
  reason: "entered" | "left" | "moved" | "unchanged";
};

/** Ray casting on one ring; holes are handled by the caller. */
function inRing(point: BoundaryCoordinates, ring: BoundaryRing): boolean {
  const { latitude: y, longitude: x } = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    // The edge straddles the ray's latitude, and the point is left of it.
    const straddles = yi > y !== yj > y;
    if (straddles && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** True when the point is inside the outline and not inside a hole. */
export function withinBoundary(point: BoundaryCoordinates, boundary: MetroBoundary): boolean {
  if (boundary.rings.length === 0) return false;
  if (!inRing(point, boundary.rings[0])) return false;
  return !boundary.rings.slice(1).some((hole) => inRing(point, hole));
}

/** The metro containing the point, or null. The first match wins deterministically. */
export function metroAt(dataset: BoundaryDataset, point: BoundaryCoordinates): string | null {
  const sorted = [...dataset.boundaries].sort((a, b) => a.metroSlug.localeCompare(b.metroSlug));
  return sorted.find((boundary) => withinBoundary(point, boundary))?.metroSlug ?? null;
}

/**
 * Compare a dataset against current assignments. Reports every city whose
 * metro would change; never applies the change.
 */
export function boundaryUpdateImpact(
  dataset: BoundaryDataset,
  cities: ReadonlyArray<CityPosition>
): AffectedCity[] {
  return cities
    .map((city): AffectedCity => {
      const proposedMetro = metroAt(dataset, city.coordinates);
      const previousMetro = city.metroSlug;
      const reason =
        previousMetro === proposedMetro
          ? "unchanged"
          : previousMetro === null
            ? "entered"
            : proposedMetro === null
              ? "left"
              : "moved";
      return { identity: city.identity, previousMetro, proposedMetro, reason };
    })
    .filter((city) => city.reason !== "unchanged")
    .sort((a, b) =>
      canonicalCityIdentity(a.identity).identityKey.localeCompare(canonicalCityIdentity(b.identity).identityKey)
    );
}

export type ReassignmentDecision = {
  identity: GeographicIdentityInput;
  accepted: boolean;
  fromMetro: string | null;
  toMetro: string | null;
  /** Required when accepted, so the move is explainable later. */
  reason: string;
  decidedBy: string;
  decidedAt: string;
};

/**
 * Turn an impact report into decisions: each affected city is accepted or
 * declined explicitly, and an accepted move must carry a reason.
 */
export function decideReassignments(
  affected: ReadonlyArray<AffectedCity>,
  decision: { accepted: (city: AffectedCity) => boolean; reason: (city: AffectedCity) => string; decidedBy: string; decidedAt: string }
): ReassignmentDecision[] {
  return affected.map((city) => {
    const accepted = decision.accepted(city);
    const reason = decision.reason(city);
    if (accepted && reason.trim() === "") {
      throw new Error(`A reassignment of ${city.identity.name} needs a reason`);
    }
    return {
      identity: city.identity,
      accepted,
      fromMetro: city.previousMetro,
      toMetro: city.proposedMetro,
      reason,
      decidedBy: decision.decidedBy,
      decidedAt: decision.decidedAt,
    };
  });
}

/**
 * The accepted decisions, applied to current assignments. Declined cities keep
 * their metro, so an update never moves them silently.
 */
export function applyReassignments(
  cities: ReadonlyArray<CityPosition>,
  decisions: ReadonlyArray<ReassignmentDecision>
): CityPosition[] {
  const accepted = new Map(
    decisions
      .filter((decision) => decision.accepted)
      .map((decision) => [canonicalCityIdentity(decision.identity).identityKey, decision.toMetro])
  );
  return cities.map((city) => {
    const key = canonicalCityIdentity(city.identity).identityKey;
    return accepted.has(key) ? { ...city, metroSlug: accepted.get(key) ?? null } : city;
  });
}
