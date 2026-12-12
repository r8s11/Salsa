import { describe, expect, it } from "vitest";
import { aggregateSceneSnapshot, buildMarkdownSnapshot } from "./scene-snapshot.mjs";

const row = (city, eventType, styles = []) => ({
  city,
  event_type: eventType,
  event_types: [eventType],
  event_taxonomy_terms: styles.map((name) => ({
    taxonomy_terms: { name, category: "dance_style", status: "active" },
  })),
});

describe("scene snapshot", () => {
  it("reconciles totals and missingness with public row data", () => {
    const rows = [
      row("boston", "social", ["Salsa"]),
      row("boston", "class", ["Salsa"]),
      row("boston", "social", ["Bachata"]),
      row("new-york-city", "social", []),
      row("new-york-city", "workshop", ["Salsa"]),
      row("miami", "social", ["Salsa"]),
    ];

    const snapshot = aggregateSceneSnapshot(rows);
    expect(snapshot.totalApprovedUpcoming).toBe(5);
    expect(snapshot.metros[0]).toMatchObject({
      slug: "boston",
      approvedUpcoming: 3,
      formatMissing: 0,
      styleMissing: 0,
      styleSmallGroupsSuppressed: 3,
    });
    expect(snapshot.metros[1]).toMatchObject({
      slug: "new-york-city",
      approvedUpcoming: 2,
      styleMissing: 1,
      styleSmallGroupsSuppressed: 1,
    });
  });

  it("renders an explicit denominator and method in Markdown", () => {
    const snapshot = {
      asOfDate: "2026-12-12",
      totalApprovedUpcoming: 72,
      metros: [
        {
          name: "Boston",
          approvedUpcoming: 36,
          formats: [{ name: "social", count: 25 }],
          formatMissing: 0,
          styles: [{ name: "Salsa", count: 6 }],
          styleSmallGroupsSuppressed: 4,
          styleMissing: 26,
        },
      ],
    };
    const markdown = buildMarkdownSnapshot(snapshot);
    expect(markdown).toContain("Total approved upcoming listings: **72**");
    expect(markdown).toContain("Approved upcoming listings: **36**");
    expect(markdown).toContain("Missing dance-style term: 26");
    expect(markdown).toContain("Small style groups: suppressed");
  });
});
