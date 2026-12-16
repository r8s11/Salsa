import { describe, expect, it } from "vitest";
import {
  canonicalCityIdentity,
  cityIdentityKey,
  normalizeCityName,
  normalizeCitySlug,
  normalizeCountryCode,
  normalizeRegionCode,
} from "./cityIdentity";

describe("canonical city identity", () => {
  it("normalizes capitalization, whitespace and punctuation", () => {
    expect(normalizeCityName("  new   york city ")).toBe("new york city");
    expect(normalizeCityName("NEW-YORK CITY")).toBe("new york city");
    expect(normalizeCitySlug({ name: "New York City", region: "NY", country: "US" }))
      .toBe("new-york-city-ny-us");
  });

  it("folds diacritics and supported naming variations", () => {
    expect(normalizeCityName("Montréal")).toBe("montreal");
    expect(cityIdentityKey({ name: "St. Louis", region: "MO", country: "USA" }))
      .toBe(cityIdentityKey({ name: "Saint Louis", region: "Missouri", country: "United States" }));
    expect(cityIdentityKey({ name: "Ft. Worth", region: "TX", country: "US" }))
      .toBe(cityIdentityKey({ name: "Fort Worth", region: "Texas", country: "us" }));
  });

  it("keeps Salem, New Hampshire and Salem, Massachusetts distinct", () => {
    const nh = canonicalCityIdentity({ name: "Salem", region: "NH", country: "US" });
    const ma = canonicalCityIdentity({ name: "Salem", region: "Massachusetts", country: "US" });
    expect(nh.nameKey).toBe(ma.nameKey);
    expect(nh.identityKey).not.toBe(ma.identityKey);
    expect(nh.regionCode).toBe("NH");
    expect(ma.regionCode).toBe("MA");
    expect(normalizeCitySlug({ name: "Salem", region: "NH", country: "US" })).toBe("salem-nh-us");
  });

  it("does not merge an unresolved region with a resolved one", () => {
    const unresolved = cityIdentityKey({ name: "Salem", country: "US" });
    const nh = cityIdentityKey({ name: "Salem", region: "NH", country: "US" });
    const ma = cityIdentityKey({ name: "Salem", region: "MA", country: "US" });
    expect(unresolved).not.toBe(nh);
    expect(unresolved).not.toBe(ma);
  });

  it("maps state and country names to codes without losing unknown values", () => {
    expect(normalizeRegionCode("New Hampshire")).toBe("NH");
    expect(normalizeRegionCode("nh")).toBe("NH");
    expect(normalizeRegionCode("Ontario")).toBe("ontario");
    expect(normalizeRegionCode(null)).toBeNull();
    expect(normalizeCountryCode("United States of America")).toBe("us");
    expect(normalizeCountryCode("Canada")).toBe("ca");
    expect(normalizeCountryCode("Utopia")).toBe("utopia");
  });
});
