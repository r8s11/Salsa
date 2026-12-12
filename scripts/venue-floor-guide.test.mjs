import { describe, expect, it } from "vitest";
import { venueFloorGuideMarkdown } from "./venue-floor-guide.mjs";

describe("venue floor guide", () => {
  it("shows only supplied public visit/access facts and explicit missing coverage", () => {
    const markdown = venueFloorGuideMarkdown({
      asOf: "2026-12-12T23:48:00Z",
      eligibleVenues: [{
        name: "The Hall",
        slug: "the-hall",
        city: "Boston",
        visitAccessNote: "Two entrance steps and a lift by appointment.",
      }],
      coverage: { activeVenues: 4, withVisitAccessNote: 1, withoutVisitAccessNote: 3 },
    });
    expect(markdown).toContain("The Hall");
    expect(markdown).toContain("/v/the-hall");
    expect(markdown).toContain("Two entrance steps");
    expect(markdown).toContain("Checked active public venues: 4");
    expect(markdown).toContain("Venues with no visit and access note: 3");
  });

  it("states a no-evidence result honestly", () => {
    const markdown = venueFloorGuideMarkdown({
      asOf: "2026-12-12T23:48:00Z",
      eligibleVenues: [],
      coverage: { activeVenues: 2, withVisitAccessNote: 0, withoutVisitAccessNote: 2 },
    });
    expect(markdown).toContain("No active public venue has a floor or accessibility fact");
    expect(markdown).toContain("A missing fact is unknown");
  });
});
