import { distanceKm, type Coordinates } from "./metro";

/**
 * Map discovery model (session 441).
 *
 * The repository has no map renderer and no public read of venue coordinates,
 * so this module is the part that must be right before any map is drawn: which
 * points may be shown, how overlapping markers are grouped, and what a radius
 * search keeps. It deals only in data a caller already obtained through the
 * approved public projections; it never reads a private address.
 *
 * Privacy rules it enforces:
 *   - a point needs a real coordinate, rounded to a coarse grid (about 1 km),
 *     so a marker never reveals a precise address;
 *   - only kinds on the allowlist (approved public entities) are plotted;
 *   - a point outside the radius is dropped, and the visitor's own position is
 *     never returned or stored.
 */

export type MapPointKind = "event" | "school" | "venue";

/** Kinds a discovery map may plot: approved public entities only. */
export const MAP_POINT_KINDS: readonly MapPointKind[] = ["event", "school", "venue"];

export type MapPoint = {
  id: string;
  kind: MapPointKind;
  name: string;
  /** Already-public location text (city, borough); never a street address. */
  area: string | null;
  latitude: number;
  longitude: number;
};

export type MapCluster = {
  /** Stable key: the grid cell, so re-renders keep the same marker. */
  key: string;
  latitude: number;
  longitude: number;
  points: MapPoint[];
};

/** About 1 km at the equator; fine enough to stay useful, coarse enough to blur. */
const COORDINATE_STEP = 0.01;

function coarse(value: number): number {
  return Math.round(value / COORDINATE_STEP) * COORDINATE_STEP;
}

/**
 * Keeps only plottable points: an allowlisted kind and a finite coordinate in
 * range, with the coordinate rounded. Anything else is dropped, not guessed.
 */
export function plottablePoints(points: ReadonlyArray<Partial<MapPoint> & { id: string }>): MapPoint[] {
  const kept: MapPoint[] = [];
  for (const point of points) {
    if (!point.kind || !MAP_POINT_KINDS.includes(point.kind)) continue;
    const { latitude, longitude } = point;
    if (typeof latitude !== "number" || typeof longitude !== "number") continue;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) continue;
    kept.push({
      id: point.id,
      kind: point.kind,
      name: point.name ?? "",
      area: point.area ?? null,
      latitude: coarse(latitude),
      longitude: coarse(longitude),
    });
  }
  return kept;
}

/**
 * Groups points that fall in the same coarse cell into one marker, so
 * overlapping markers become one with a count instead of a pile.
 */
export function clusterPoints(points: ReadonlyArray<MapPoint>): MapCluster[] {
  const cells = new Map<string, MapPoint[]>();
  for (const point of points) {
    const key = `${point.latitude.toFixed(2)}:${point.longitude.toFixed(2)}`;
    const cell = cells.get(key);
    if (cell) cell.push(point);
    else cells.set(key, [point]);
  }
  return [...cells.entries()]
    .map(([key, members]) => {
      const latitude = members.reduce((sum, p) => sum + p.latitude, 0) / members.length;
      const longitude = members.reduce((sum, p) => sum + p.longitude, 0) / members.length;
      return { key, latitude, longitude, points: members };
    })
    .sort((a, b) => b.points.length - a.points.length || a.key.localeCompare(b.key));
}

/**
 * Radius search around the visitor: at most `radiusKm` away. The centre is
 * used only to filter and is not part of the result.
 */
export function pointsWithinRadius(
  points: ReadonlyArray<MapPoint>,
  centre: Coordinates,
  radiusKm: number
): MapPoint[] {
  if (!(radiusKm > 0)) return [];
  return points.filter((point) => distanceKm(centre, point) <= radiusKm);
}

/**
 * The whole map for one visitor: plottable, filtered to the radius, then
 * clustered. An empty result is honest (nothing nearby), never padded.
 */
export function buildDiscoveryMap(
  points: ReadonlyArray<Partial<MapPoint> & { id: string }>,
  options: { centre?: Coordinates | null; radiusKm?: number } = {}
): MapCluster[] {
  const plottable = plottablePoints(points);
  const within = options.centre
    ? pointsWithinRadius(plottable, options.centre, options.radiusKm ?? 50)
    : plottable;
  return clusterPoints(within);
}
