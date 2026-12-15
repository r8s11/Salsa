import { describe, expect, it } from "vitest";
import {
  cityLookupKey,
  duplicateCityIdentityKeys,
  findCanonicalCity,
  type CityLookupEntry,
} from "./cityLookup";

const catalog: CityLookupEntry[] = [
  { slug: "new-york-city", name: "New York City", stateRegion: "NY", countryCode: "US" },
  { slug: "salem-nh", name: "Salem", stateRegion: "NH", countryCode: "US" },
  { slug: "salem-ma", name: "Salem", stateRegion: "MA", countryCode: "US" },
  { slug: "montreal", name: "Montreal", stateRegion: "QC", countryCode: "CA" },
];

describe("canonical city lookup", () => {
  it("finds an existing city from equivalent names, regions and country names", () => {
    const result = findCanonicalCity(
      { name: "  new   york city ", region: "New York", country: "United States of America" },
      catalog
    );
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.match.city.slug).toBe("new-york-city");
      expect(result.match.canonical.regionCode).toBe("NY");
      expect(result.match.canonical.countryCode).toBe("us");
    }
  });

  it("keeps same-named cities in different regions distinct", () => {
    expect(findCanonicalCity({ name: "Salem", region: "NH", country: "US" }, catalog)).toMatchObject({
      status: "found",
      match: { city: { slug: "salem-nh" } },
    });
    expect(findCanonicalCity({ name: "Salem", region: "Massachusetts", country: "USA" }, catalog)).toMatchObject({
      status: "found",
      match: { city: { slug: "salem-ma" } },
    });
  });

  it("returns missing for a new city or an incomplete identity that must not merge", () => {
    expect(findCanonicalCity({ name: "Salem", country: "US" }, catalog)).toEqual({
      status: "missing",
      canonical: expect.objectContaining({ identityKey: "salem||us" }),
    });
    expect(findCanonicalCity({ name: "Austin", region: "TX", country: "US" }, catalog).status).toBe("missing");
  });

  it("reports duplicate catalog entries as ambiguous so callers do not create another", () => {
    const duplicateCatalog: CityLookupEntry[] = [
      ...catalog,
      { slug: "nyc-legacy", name: "New York City", stateRegion: "New York", countryCode: "USA" },
    ];
    const result = findCanonicalCity({ name: "New York City", region: "NY", country: "US" }, duplicateCatalog);
    expect(result.status).toBe("ambiguous");
    if (result.status === "ambiguous") {
      expect(result.matches.map((match) => match.city.slug)).toEqual(["new-york-city", "nyc-legacy"]);
    }
    expect(duplicateCityIdentityKeys(duplicateCatalog)).toEqual(["new york city|NY|us"]);
    expect(cityLookupKey(catalog[0])).toBe("new york city|NY|us");
  });

  it("folds diacritics and region/country codes consistently", () => {
    expect(findCanonicalCity({ name: "Montréal", region: "Quebec", country: "Canada" }, catalog).status)
      .toBe("missing");
    expect(findCanonicalCity({ name: "Montréal", region: "QC", country: "Canada" }, catalog)).toMatchObject({
      status: "found",
      match: { city: { slug: "montreal" } },
    });
  });
});
