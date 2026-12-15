import { describe, expect, it } from "vitest";
import { POSTER_CITY_CODES, posterCityCode } from "./posterFormat";

describe("posterCityCode", () => {
  it("keeps the curated code for a listed metro", () => {
    expect(posterCityCode("new-york-city")).toBe("NYC");
    expect(posterCityCode("boston")).toBe("BOS");
  });

  it("derives a code for a newly registered metro with no map entry", () => {
    const fresh = "chula-vista";
    expect(POSTER_CITY_CODES[fresh]).toBeUndefined();
    expect(posterCityCode(fresh)).toBe("CV");
  });

  it("uses the metro name's acronym when it has one", () => {
    expect(posterCityCode("washington-dc")).toBe("DC");
  });

  it("prints nothing for an empty city", () => {
    expect(posterCityCode(null)).toBe("");
    expect(posterCityCode("")).toBe("");
  });
});
