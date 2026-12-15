import { describe, expect, it } from "vitest";
import {
  MAP_POINT_KINDS,
  buildDiscoveryMap,
  clusterPoints,
  plottablePoints,
  pointsWithinRadius,
  type MapPoint,
} from "./mapDiscovery";

const boston = { latitude: 42.3601, longitude: -71.0589 };
const point = (id: string, latitude: number, longitude: number, kind: MapPoint["kind"] = "venue"): MapPoint => ({
  id,
  kind,
  name: `Point ${id}`,
  area: "Boston",
  latitude,
  longitude,
});

describe("map discovery", () => {
  it("plots only allowlisted kinds with a real coordinate", () => {
    // A kind outside the allowlist, as untrusted input could carry it.
    const untrusted = { id: "c", kind: "instructor" as never, latitude: 42.36, longitude: -71.06 };
    const kept = plottablePoints([
      untrusted,
      point("a", 42.36, -71.06),
      point("b", 42.36, -71.06, "school"),
      { id: "d", kind: "venue", latitude: Number.NaN, longitude: -71.06 },
      { id: "e", kind: "venue", latitude: 91, longitude: -71.06 },
      { id: "f", kind: "event" },
    ]);
    expect(kept.map((p) => p.id)).toEqual(["a", "b"]);
    expect(MAP_POINT_KINDS).toEqual(["event", "school", "venue"]);
  });

  it("rounds coordinates to a coarse grid so a marker never reveals an address", () => {
    const [kept] = plottablePoints([point("a", 42.3617, -71.05886)]);
    expect(kept.latitude).toBe(42.36);
    expect(kept.longitude).toBe(-71.06);
  });

  it("groups overlapping markers into one cluster with a stable key", () => {
    const clusters = clusterPoints(plottablePoints([
      point("a", 42.361, -71.061),
      point("b", 42.362, -71.059),
      point("c", 42.37, -71.08),
    ]));
    expect(clusters).toHaveLength(2);
    expect(clusters[0].points.map((p) => p.id)).toEqual(["a", "b"]);
    expect(clusters[0].key).toBe("42.36:-71.06");
    expect(clusterPoints(clusters[0].points)[0].key).toBe(clusters[0].key);
  });

  it("keeps only points inside the radius, and drops everything for an invalid radius", () => {
    const near = plottablePoints([point("near", 42.37, -71.06)]);
    const far = plottablePoints([point("far", 40.71, -74.01)]); // NYC
    expect(pointsWithinRadius([...near, ...far], boston, 50).map((p) => p.id)).toEqual(["near"]);
    expect(pointsWithinRadius([...near, ...far], boston, 0)).toEqual([]);
  });

  it("returns an honest empty map when nothing is nearby", () => {
    expect(buildDiscoveryMap([point("nyc", 40.71, -74.01)], { centre: boston, radiusKm: 50 })).toEqual([]);
    expect(buildDiscoveryMap([point("a", 42.36, -71.06)])).toHaveLength(1);
  });
});
