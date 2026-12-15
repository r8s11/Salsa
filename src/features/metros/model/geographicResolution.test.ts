import { describe, expect, it } from "vitest";
import { resolveGeography, type LocationInput } from "./geographicResolution";

const catalog = [
  { slug: "new-york-city", name: "New York City", stateRegion: "NY", countryCode: "US" },
  { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US" },
];
const metrosWithCoordinates = [
  { slug: "new-york-city", latitude: 40.7128, longitude: -74.006 },
  { slug: "boston", latitude: 42.3601, longitude: -71.0589 },
];
const now = () => "2026-12-15T00:00:00Z";
const resolve = (input: LocationInput) => resolveGeography(input, { catalog, metrosWithCoordinates, now });

describe("resolveGeography", () => {
  it("resolves a structured known city to its metro", () => {
    const result = resolve({ city: "new york city", region: "New York", country: "United States" });
    expect(result.assignment).toMatchObject({ status: "assigned", metro: { slug: "new-york-city" } });
    expect(result.record).toMatchObject({ metroSlug: "new-york-city", source: "automatic", history: [{ at: now() }] });
    expect(result.usable).toBe(true);
    expect(result.validation.valid).toBe(true);
  });

  it("resolves a free-text line the same way a structured one resolves", () => {
    const fromLine = resolve({ addressLine: "123 Broadway, New York, NY 10012, US" });
    const structured = resolve({ street: "123 Broadway", city: "New York", region: "NY", postalCode: "10012", country: "US" });
    expect(fromLine.assignment).toEqual(structured.assignment);
    expect(fromLine.address.city).toBe(structured.address.city);
  });

  it("keeps an unknown city valid and unresolved instead of inventing a metro", () => {
    const result = resolve({ city: "Chula Vista", region: "CA", country: "US" });
    expect(result.assignment).toEqual({ status: "unresolved", identity: { name: "Chula Vista", region: "CA", country: "us" } });
    expect(result.record).toMatchObject({ metroSlug: null, source: "unresolved" });
    expect(result.usable).toBe(true);
  });

  it("flags a coordinate far from the assigned metro", () => {
    const result = resolve({ city: "New York City", region: "NY", country: "US", coordinates: { latitude: 34.05, longitude: -118.24 } });
    expect(result.assignment.status).toBe("assigned");
    expect(result.validation.issues.map((issue) => issue.code)).toContain("coordinates-far-from-city");
  });

  it("is not usable without a city, and says why", () => {
    const result = resolve({ addressLine: "123 Broadway" });
    expect(result.usable).toBe(false);
    expect(result.validation.issues.map((issue) => issue.code)).toEqual(["missing-city", "missing-region", "missing-country"]);
  });
});
