import { describe, expect, it } from "vitest";
import {
  applyReassignments,
  boundaryUpdateImpact,
  decideReassignments,
  metroAt,
  withinBoundary,
  type BoundaryDataset,
  type CityPosition,
} from "./metroBoundaries";

// A square around Manhattan-ish coordinates and a square around Boston.
const square = (minLng: number, minLat: number, size: number) => [
  [minLng, minLat] as const,
  [minLng + size, minLat] as const,
  [minLng + size, minLat + size] as const,
  [minLng, minLat + size] as const,
  [minLng, minLat] as const,
];

const dataset: BoundaryDataset = {
  source: "test",
  version: "1",
  publishedAt: "2026-01-01",
  retrievedAt: "2026-12-15",
  boundaries: [
    { metroSlug: "new-york-city", rings: [square(-74.1, 40.6, 0.2)] },
    { metroSlug: "boston", rings: [square(-71.2, 42.2, 0.2)] },
  ],
};

const city = (name: string, region: string, lng: number, lat: number, metroSlug: string | null): CityPosition => ({
  identity: { name, region, country: "US" },
  metroSlug,
  coordinates: { latitude: lat, longitude: lng },
});

describe("withinBoundary / metroAt", () => {
  it("contains a point inside the outline", () => {
    expect(withinBoundary({ latitude: 40.7, longitude: -74.0 }, dataset.boundaries[0])).toBe(true);
  });

  it("excludes a point outside", () => {
    expect(withinBoundary({ latitude: 34.05, longitude: -118.24 }, dataset.boundaries[0])).toBe(false);
  });

  it("excludes a point inside a hole", () => {
    const withHole = {
      metroSlug: "new-york-city",
      rings: [square(-74.1, 40.6, 0.2), square(-74.05, 40.65, 0.02)],
    };
    expect(withinBoundary({ latitude: 40.66, longitude: -74.04 }, withHole)).toBe(false);
    expect(withinBoundary({ latitude: 40.61, longitude: -74.09 }, withHole)).toBe(true);
  });

  it("has no metro for an empty boundary set", () => {
    expect(withinBoundary({ latitude: 0, longitude: 0 }, { metroSlug: "x", rings: [] })).toBe(false);
  });

  it("returns the containing metro", () => {
    expect(metroAt(dataset, { latitude: 42.36, longitude: -71.06 })).toBe("boston");
    expect(metroAt(dataset, { latitude: 0, longitude: 0 })).toBeNull();
  });
});

describe("boundaryUpdateImpact", () => {
  it("reports entered, moved and left cities, not unchanged ones", () => {
    const cities = [
      city("Manhattan", "NY", -74.0, 40.7, "new-york-city"),
      city("Cambridge", "MA", -71.1, 42.37, "new-york-city"),
      city("Los Angeles", "CA", -118.24, 34.05, "boston"),
      city("Newark", "NJ", -74.0, 40.7, null),
      city("Stable", "NY", -74.0, 40.7, "new-york-city"),
    ];
    const impact = boundaryUpdateImpact(dataset, cities);
    expect(impact.map((entry) => [entry.identity.name, entry.reason, entry.previousMetro, entry.proposedMetro])).toEqual([
      ["Cambridge", "moved", "new-york-city", "boston"],
      ["Los Angeles", "left", "boston", null],
      ["Newark", "entered", null, "new-york-city"],
    ]);
  });

  it("is deterministic regardless of input order", () => {
    const a = city("A", "NY", -74.0, 40.7, "boston");
    const b = city("B", "NY", -74.0, 40.7, "boston");
    expect(boundaryUpdateImpact(dataset, [a, b])).toEqual(boundaryUpdateImpact(dataset, [b, a]));
  });
});

describe("decideReassignments / applyReassignments", () => {
  const cities = [
    city("Cambridge", "MA", -71.1, 42.37, "new-york-city"),
    city("Los Angeles", "CA", -118.24, 34.05, "boston"),
  ];
  const affected = boundaryUpdateImpact(dataset, cities);

  it("requires a reason for an accepted move", () => {
    expect(() =>
      decideReassignments(affected, { accepted: () => true, reason: () => "  ", decidedBy: "admin", decidedAt: "2026-12-15" })
    ).toThrow(/needs a reason/);
  });

  it("applies only accepted decisions", () => {
    const decisions = decideReassignments(affected, {
      accepted: (entry) => entry.identity.name === "Cambridge",
      reason: (entry) => `Boundary ${entry.proposedMetro ?? "none"} covers it`,
      decidedBy: "admin",
      decidedAt: "2026-12-15",
    });
    const applied = applyReassignments(cities, decisions);
    expect(applied.find((entry) => entry.identity.name === "Cambridge")?.metroSlug).toBe("boston");
    // Declined: kept exactly as it was, never moved silently.
    expect(applied.find((entry) => entry.identity.name === "Los Angeles")?.metroSlug).toBe("boston");
  });

  it("leaves cities untouched when every decision is declined", () => {
    const decisions = decideReassignments(affected, {
      accepted: () => false,
      reason: () => "Not this update",
      decidedBy: "admin",
      decidedAt: "2026-12-15",
    });
    expect(applyReassignments(cities, decisions)).toEqual(cities);
  });
});
