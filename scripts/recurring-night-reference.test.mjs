import { describe, expect, it } from "vitest";
import { aggregateRecurringNights, recurringNightMarkdown } from "./recurring-night-reference.mjs";

describe("recurring night reference", () => {
  it("returns no confirmed night when the public data has no recurring rows", () => {
    expect(aggregateRecurringNights([])).toEqual([]);
  });

  it("excludes cancelled and pending rows", () => {
    const rows = [
      { id: "a", series_id: "s1", city: "boston", title: "Tuesday Night", status: "approved", event_date: "2026-12-08T00:30:00Z" },
      { id: "b", series_id: "s1", city: "boston", title: "Tuesday Night", status: "cancelled", event_date: "2026-12-15T00:30:00Z" },
      { id: "c", series_id: "s1", city: "boston", title: "Tuesday Night", status: "pending", event_date: "2026-12-22T00:30:00Z" },
    ];
    expect(aggregateRecurringNights(rows)).toEqual([]);
  });

  it("states the zero-row coverage result and method explicitly", () => {
    const markdown = recurringNightMarkdown({
      asOf: "2026-12-12T23:41:34Z",
      approvedRecurringRows: 0,
      confirmed: [],
    });
    expect(markdown).toContain("No confirmed recurring night");
    expect(markdown).toContain("Approved recurring rows returned: **0**");
    expect(markdown).toContain("not a statement that these cities have no recurring dances");
  });
});
