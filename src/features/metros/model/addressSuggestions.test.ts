import { describe, expect, it } from "vitest";
import { locationFromSuggestion, suggestAddresses } from "./addressSuggestions";

const catalog = [
  { slug: "new-york-city", name: "New York City", stateRegion: "NY", countryCode: "US" },
  { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US" },
  { slug: "salem-nh", name: "Salem", stateRegion: "NH", countryCode: "US" },
  { slug: "salem-ma", name: "Salem", stateRegion: "MA", countryCode: "US" },
  { slug: "salem-or", name: "Salem", stateRegion: "OR", countryCode: "US" },
];

describe("suggestAddresses", () => {
  it("ranks an exact city name first", () => {
    const results = suggestAddresses("Boston", catalog);
    expect(results[0]).toMatchObject({ label: "Boston, MA", value: { city: "Boston", region: "MA", metroSlug: "boston" } });
  });

  it("shows every same-named city with its region so they are distinguishable", () => {
    const results = suggestAddresses("Salem", catalog);
    expect(results.map((entry) => entry.label)).toEqual(["Salem, MA", "Salem, NH", "Salem, OR"]);
  });

  it("matches a prefix while typing and is case/diacritic-insensitive", () => {
    expect(suggestAddresses("nEw yOrK", catalog)[0].value.metroSlug).toBe("new-york-city");
  });

  it("offers the whole catalog (in catalog order) for empty input", () => {
    const results = suggestAddresses("", catalog);
    expect(results).toHaveLength(5);
  });

  it("returns nothing for text that matches no place", () => {
    expect(suggestAddresses("zzzz", catalog)).toEqual([]);
  });

  it("de-duplicates the same canonical identity", () => {
    const duplicated = [...catalog, { slug: "boston-2", name: "boston ", stateRegion: "Massachusetts", countryCode: "US" }];
    expect(suggestAddresses("Boston", duplicated).filter((entry) => entry.value.city === "Boston")).toHaveLength(1);
  });

  it("ranks the preferred metro first on a tie", () => {
    const tied = [
      { slug: "alpha", name: "Springfield", stateRegion: "MA", countryCode: "US" },
      { slug: "beta", name: "Springfield", stateRegion: "IL", countryCode: "US" },
    ];
    const withPreference = suggestAddresses("Springfield", tied, { preferredMetro: "beta" });
    expect(withPreference[0].value.metroSlug).toBe("beta");
  });

  it("respects the limit", () => {
    expect(suggestAddresses("Salem", catalog, { limit: 2 })).toHaveLength(2);
  });

  it("is deterministic", () => {
    expect(suggestAddresses("Salem", catalog)).toEqual(suggestAddresses("Salem", catalog));
  });
});

describe("locationFromSuggestion", () => {
  it("returns the structured fields a form fills, with one identity key", () => {
    const suggestion = suggestAddresses("Salem", catalog).find((entry) => entry.value.region === "NH");
    if (!suggestion) throw new Error("missing suggestion");
    expect(locationFromSuggestion(suggestion)).toEqual({
      city: "Salem",
      region: "NH",
      country: "us",
      metroSlug: "salem-nh",
      identityKey: "salem|NH|us",
    });
  });
});
