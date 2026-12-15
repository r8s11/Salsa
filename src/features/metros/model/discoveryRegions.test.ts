import { describe, expect, it } from "vitest";
import {
  addDiscoveryRegion,
  dedupeRegionResults,
  discoveryRegionsFor,
  membershipIssues,
  removeDiscoveryRegion,
  setPrimaryMetro,
  type CityRegionMembership,
} from "./discoveryRegions";

// Manhattan-ish position, with Boston and Philadelphia region centres nearby-ish.
const city: CityRegionMembership = {
  identity: { name: "Jersey City", region: "NJ", country: "US" },
  primaryMetro: "new-york-city",
  coordinates: { latitude: 40.7282, longitude: -74.0776 },
  regions: [{ regionSlug: "new-york-city", source: "official", justification: "Official metro membership" }],
};

describe("addDiscoveryRegion / removeDiscoveryRegion", () => {
  it("adds a region without changing identity or primary metro", () => {
    const next = addDiscoveryRegion(city, { regionSlug: "philadelphia", source: "commuter", justification: "Train line", radiusKm: 150 });
    expect(next.regions.map((r) => r.regionSlug)).toEqual(["new-york-city", "philadelphia"]);
    expect(next.identity).toEqual(city.identity);
    expect(next.primaryMetro).toBe("new-york-city");
  });

  it("refuses a duplicate region and a blank justification", () => {
    expect(() => addDiscoveryRegion(city, { regionSlug: "new-york-city", source: "adjacent", justification: "x" })).toThrow(/Already/);
    expect(() => addDiscoveryRegion(city, { regionSlug: "x", source: "adjacent", justification: " " })).toThrow(/justification/);
  });

  it("removes a discovery region but keeps the official metro", () => {
    const next = removeDiscoveryRegion(
      addDiscoveryRegion(city, { regionSlug: "philadelphia", source: "commuter", justification: "Train" }),
      "philadelphia"
    );
    expect(next.regions.map((r) => r.regionSlug)).toEqual(["new-york-city"]);
    expect(next.primaryMetro).toBe("new-york-city");
  });

  it("sets the one official metro independently", () => {
    expect(setPrimaryMetro(city, null).primaryMetro).toBeNull();
    expect(setPrimaryMetro(city, "boston").primaryMetro).toBe("boston");
  });
});

describe("discoveryRegionsFor", () => {
  const regions = [
    { slug: "boston", center: { latitude: 42.36, longitude: -71.06 } },
    { slug: "new-york-city", center: { latitude: 40.71, longitude: -74.01 } },
    { slug: "philadelphia", center: { latitude: 39.95, longitude: -75.17 } },
    { slug: "los-angeles", center: { latitude: 34.05, longitude: -118.24 } },
    { slug: "no-center", center: null },
  ];

  it("includes the official metro and every region within reach", () => {
    const slugs = discoveryRegionsFor(city, regions, { defaultRadiusKm: 150 }).map((r) => r.regionSlug);
    expect(slugs).toContain("new-york-city");
    expect(slugs).toContain("philadelphia");
    expect(slugs).not.toContain("boston");
    expect(slugs).not.toContain("los-angeles");
    expect(slugs).not.toContain("no-center");
  });

  it("uses a curated radius for a region that is not already a member", () => {
    const nearby = addDiscoveryRegion(city, { regionSlug: "philadelphia", source: "commuter", justification: "Train", radiusKm: 5 });
    const slugs = discoveryRegionsFor(nearby, regions, { defaultRadiusKm: 150 }).map((r) => r.regionSlug);
    // 5 km does not reach Philadelphia (~130 km), and the entry is explicit so it is kept.
    expect(slugs).toContain("philadelphia");
    expect(discoveryRegionsFor(nearby, regions).find((r) => r.regionSlug === "philadelphia")?.source).toBe("commuter");
    // Without an explicit entry, the default radius would include it.
    expect(discoveryRegionsFor(city, regions, { defaultRadiusKm: 150 }).map((r) => r.regionSlug)).toContain("philadelphia");
  });

  it("is deterministic", () => {
    expect(discoveryRegionsFor(city, regions)).toEqual(discoveryRegionsFor(city, regions));
  });

  it("keeps only the official metro when there is no position", () => {
    expect(discoveryRegionsFor({ ...city, coordinates: null }, regions).map((r) => r.regionSlug)).toEqual(["new-york-city"]);
  });
});

describe("dedupeRegionResults", () => {
  it("returns an entity listed in two overlapping regions once", () => {
    const results = [
      { regionSlug: "new-york-city", items: [{ id: "e1", identity: { name: "Jersey City", region: "NJ", country: "US" } }, { id: "e2" }] },
      { regionSlug: "philadelphia", items: [{ id: "e1-other", identity: { name: "jersey city", region: "New Jersey", country: "USA" } }, { id: "e3" }] },
    ];
    expect(dedupeRegionResults(results, ["new-york-city", "philadelphia"]).map((item) => item.id)).toEqual(["e1", "e2", "e3"]);
  });

  it("ignores regions that are not selected", () => {
    const results = [
      { regionSlug: "new-york-city", items: [{ id: "e1" }] },
      { regionSlug: "boston", items: [{ id: "e2" }] },
    ];
    expect(dedupeRegionResults(results, ["new-york-city"]).map((item) => item.id)).toEqual(["e1"]);
  });
});

describe("membershipIssues", () => {
  it("accepts a consistent membership", () => {
    expect(membershipIssues(city)).toEqual([]);
  });

  it("flags a primary metro that is not a region, duplicates, and missing justification", () => {
    const broken: CityRegionMembership = {
      ...city,
      primaryMetro: "boston",
      regions: [
        { regionSlug: "new-york-city", source: "official", justification: "x" },
        { regionSlug: "new-york-city", source: "commuter", justification: "" },
      ],
    };
    expect(membershipIssues(broken)).toEqual([
      "Duplicate discovery region",
      "The official metro is not one of the discovery regions",
      "Region new-york-city has no justification",
    ]);
  });
});
