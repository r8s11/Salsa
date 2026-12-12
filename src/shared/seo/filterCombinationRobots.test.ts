import { describe, expect, it } from "vitest";
import { filterCombinationRobots } from "./filterCombinationRobots";

describe("filterCombinationRobots", () => {
  it("indexes a page with no filters", () => {
    expect(filterCombinationRobots(new URLSearchParams(""))).toBeUndefined();
  });

  it("keeps the shareable calendar views indexable, with the canonical calendar URL", () => {
    for (const query of ["?type=class", "?window=tonight", "?window=weekend", "?week=2026-12-07"]) {
      expect(filterCombinationRobots(new URLSearchParams(query)), "calendar").toBeUndefined();
    }
  });

  it("keeps the one-event deep link indexable (it opens a public event)", () => {
    expect(
      filterCombinationRobots(new URLSearchParams("?event=2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c"))
    ).toBeUndefined();
  });

  it("noindexes a free-text search, which is an unbounded query space", () => {
    expect(filterCombinationRobots(new URLSearchParams("?q=salsa"))).toBe("noindex, follow");
    expect(filterCombinationRobots(new URLSearchParams("?type=class&q=bachata"))).toBe("noindex, follow");
  });

  it("noindexes stacked filters on the calendar", () => {
    expect(filterCombinationRobots(new URLSearchParams("?type=class&window=tonight"))).toBe("noindex, follow");
    expect(filterCombinationRobots(new URLSearchParams("?type=class&week=2026-12-07"))).toBe("noindex, follow");
  });

  it("noindexes a directory search but keeps a plain city browse indexable", () => {
    expect(filterCombinationRobots(new URLSearchParams("?city=boston"), { directory: true })).toBeUndefined();
    expect(filterCombinationRobots(new URLSearchParams("?city=boston&q=dj"), { directory: true })).toBe("noindex, follow");
    expect(filterCombinationRobots(new URLSearchParams("?borough=brooklyn"), { directory: true })).toBe("noindex, follow");
    expect(filterCombinationRobots(new URLSearchParams("?style=salsa"), { directory: true })).toBe("noindex, follow");
  });

  it("always follows links, so a visitor can leave a noindex page", () => {
    expect(filterCombinationRobots(new URLSearchParams("?q=x"))).toBe("noindex, follow");
  });
});
