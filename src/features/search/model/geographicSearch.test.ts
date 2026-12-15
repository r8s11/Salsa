import { describe, expect, it } from "vitest";
import { dedupeEntities, parseSearchQuery, suggestLocations } from "./geographicSearch";

const catalog = [
  { slug: "new-york-city", name: "New York City", stateRegion: "NY", countryCode: "US" },
  { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US" },
  { slug: "salem-nh", name: "Salem", stateRegion: "NH", countryCode: "US" },
  { slug: "salem-ma", name: "Salem", stateRegion: "MA", countryCode: "US" },
];

describe("suggestLocations", () => {
  it("offers a city and a metro as distinct kinds", () => {
    const results = suggestLocations("Boston", catalog);
    expect(results[0]).toMatchObject({ kind: "city", label: "Boston, MA", metroSlug: "boston" });
    expect(results.find((entry) => entry.kind === "metro")).toMatchObject({ label: "Boston metro", metroSlug: "boston" });
  });

  it("distinguishes a borough from its surrounding metro", () => {
    const results = suggestLocations("Brooklyn", catalog);
    expect(results[0]).toMatchObject({ kind: "borough", metroSlug: "new-york-city", label: "Brooklyn, NY" });
  });

  it("keeps same-named cities apart by region", () => {
    const results = suggestLocations("Salem", catalog).filter((entry) => entry.kind === "city");
    expect(results.map((entry) => entry.label)).toEqual(["Salem, MA", "Salem, NH"]);
  });

  it("matches a region name", () => {
    expect(suggestLocations("Massachusetts", catalog)[0]).toMatchObject({ metroSlug: "boston" });
  });

  it("returns nothing for empty input and respects the limit", () => {
    expect(suggestLocations("  ", catalog)).toEqual([]);
    expect(suggestLocations("Salem", catalog, { limit: 2 })).toHaveLength(2);
  });

  it("does not repeat the same kind and place", () => {
    const results = suggestLocations("new york", catalog);
    const keys = results.map((entry) => `${entry.kind}:${entry.metroSlug}:${entry.city ?? ""}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("dedupeEntities", () => {
  it("returns an entity found through a city and its metro once", () => {
    expect(dedupeEntities([[{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "c" }]])).toEqual([{ id: "a" }, { id: "b" }, { id: "c" }]);
  });
});

describe("parseSearchQuery", () => {
  it("extracts an entity type and keeps the rest as text", () => {
    expect(parseSearchQuery("schools in Brooklyn", ["school", "venue", "instructor"])).toEqual({
      text: "Brooklyn",
      kind: "school",
      location: "Brooklyn",
    });
  });

  it("accepts the singular and leaves unknown words in the text", () => {
    expect(parseSearchQuery("venue Havana Club", ["school", "venue"])).toEqual({
      text: "Havana Club",
      kind: "venue",
      location: "Havana Club",
    });
  });

  it("returns no kind when none is named", () => {
    expect(parseSearchQuery("Bachata social", ["school", "venue"])).toEqual({
      text: "Bachata social",
      kind: null,
      location: "Bachata social",
    });
  });
});
