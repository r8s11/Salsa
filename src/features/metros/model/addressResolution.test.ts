import { describe, expect, it } from "vitest";
import { parseAddressLine, resolveAddress, resolveAddressLine, validateResolvedAddress } from "./addressResolution";

describe("parseAddressLine", () => {
  it("splits street, city, region, postal and country", () => {
    expect(parseAddressLine("123 Broadway, New York, NY 10012, United States")).toEqual({
      street: "123 Broadway",
      city: "New York",
      region: "NY",
      postalCode: "10012",
      country: "United States",
    });
  });

  it("keeps a lone street without inventing fields", () => {
    expect(parseAddressLine("123 Broadway")).toEqual({
      street: "123 Broadway",
      city: null,
      region: null,
      postalCode: null,
      country: null,
    });
  });

  it("collapses whitespace and drops empty segments", () => {
    const parsed = parseAddressLine("  45   West St ,  Brooklyn ,  New York , USA ");
    expect(parsed.street).toBe("45 West St");
    expect(parsed.city).toBe("Brooklyn");
    expect(parsed.region).toBe("New York");
    expect(parsed.country).toBe("USA");
  });

  it("accepts a standalone postal segment and a zip+4", () => {
    expect(parseAddressLine("1 Main St, Salem, MA, 01970-1234, USA").postalCode).toBe("01970-1234");
  });

  it("returns all nulls for blank input", () => {
    expect(parseAddressLine("   ")).toEqual({
      street: null,
      city: null,
      region: null,
      postalCode: null,
      country: null,
    });
  });
});

describe("resolveAddress", () => {
  it("normalizes region and country into a canonical identity", () => {
    const resolved = resolveAddress({
      city: "  new   york city ",
      region: "New York",
      country: "United States",
    });
    expect(resolved.identity).toEqual({ name: "New York City", region: "NY", country: "us" });
  });

  it("keeps same-named cities in different states distinct", () => {
    const nh = resolveAddress({ city: "Salem", region: "NH", country: "US" }).identity;
    const ma = resolveAddress({ city: "Salem", region: "MA", country: "US" }).identity;
    expect(nh).not.toEqual(ma);
    expect(nh?.region).toBe("NH");
    expect(ma?.region).toBe("MA");
  });

  it("has no identity when city is missing", () => {
    expect(resolveAddress({ street: "1 Main St", region: "MA" }).identity).toBeNull();
  });

  it("keeps valid coordinates", () => {
    expect(resolveAddress({ city: "Boston", coordinates: { latitude: 42.36, longitude: -71.06 } }).coordinates).toEqual({
      latitude: 42.36,
      longitude: -71.06,
    });
  });

  it("drops out-of-range or non-finite coordinates", () => {
    expect(resolveAddress({ city: "Boston", coordinates: { latitude: 91, longitude: 0 } }).coordinates).toBeNull();
    expect(resolveAddress({ city: "Boston", coordinates: { latitude: Number.NaN, longitude: 0 } }).coordinates).toBeNull();
    expect(resolveAddress({ city: "Boston", coordinates: { latitude: 0, longitude: 181 } }).coordinates).toBeNull();
  });
});

describe("resolveAddressLine", () => {
  it("parses and resolves in one step", () => {
    const resolved = resolveAddressLine("500 Salsa Way, Los Angeles, California 90012, US");
    expect(resolved).toMatchObject({
      street: "500 Salsa Way",
      city: "Los Angeles",
      region: "California",
      postalCode: "90012",
      country: "US",
    });
    expect(resolved.identity).toEqual({ name: "Los Angeles", region: "CA", country: "us" });
  });
});

describe("validateResolvedAddress", () => {
  const nyc = { slug: "new-york-city", latitude: 40.7128, longitude: -74.006 };
  const codes = (input: Parameters<typeof resolveAddressLine>[0], metro = nyc) =>
    validateResolvedAddress(resolveAddressLine(input), metro).issues.map((issue) => issue.code);

  it("accepts a complete address near its metro", () => {
    const resolved = resolveAddressLine("123 Broadway, New York, NY 10012, US");
    expect(validateResolvedAddress(resolved, nyc)).toEqual({ valid: true, issues: [] });
  });

  it("flags missing city, region and country instead of guessing", () => {
    expect(codes("123 Broadway")).toEqual(["missing-city", "missing-region", "missing-country"]);
  });

  it("flags a region that is not a known US state", () => {
    expect(codes("1 Main St, Springfield, XX 01101, US")).toContain("unknown-region");
  });

  it("does not apply the US region check to other countries", () => {
    expect(codes("1 Rue, Montreal, Quebec, Canada")).not.toContain("unknown-region");
  });

  it("flags coordinates far from the matched metro", () => {
    const resolved = resolveAddress({ city: "New York", region: "NY", country: "US", coordinates: { latitude: 34.05, longitude: -118.24 } });
    const result = validateResolvedAddress(resolved, nyc);
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain("coordinates-far-from-city");
  });

  it("accepts coordinates when the metro has no known position", () => {
    const resolved = resolveAddress({ city: "New York", region: "NY", country: "US", coordinates: { latitude: 34.05, longitude: -118.24 } });
    expect(validateResolvedAddress(resolved, { slug: "unknown", latitude: null, longitude: null }).valid).toBe(true);
  });

  it("drops out-of-range coordinates before validation", () => {
    const resolved = resolveAddress({ city: "New York", region: "NY", country: "US", coordinates: { latitude: 999, longitude: 0 } });
    expect(resolved.coordinates).toBeNull();
    expect(validateResolvedAddress(resolved, nyc).valid).toBe(true);
  });
});
