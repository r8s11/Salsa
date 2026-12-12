import { describe, expect, it } from "vitest";
import { seriesPattern, upcomingOccurrences } from "./seriesPattern";

// 00:30 UTC is the previous evening in New York, so Dec 2 UTC is Tuesday
// 7:30 PM there. The dates are the Wednesday-UTC midnights of Tuesdays.
const tuesday = (day: string, id = day) => ({
  id,
  event_date: `2026-12-${day}T00:30:00Z`,
  status: "approved",
});

describe("seriesPattern", () => {
  it("names the weekday and time when two or more occurrences agree", () => {
    expect(seriesPattern([tuesday("02"), tuesday("09"), tuesday("16")])).toEqual({
      label: "Tuesdays at 7:30 PM",
      count: 3,
    });
  });

  it("uses the city's day, not the device's, for a date near midnight", () => {
    // 2026-12-02 00:30 UTC is still Tuesday evening (Dec 1) in New York.
    expect(seriesPattern([tuesday("02"), tuesday("09")])?.label).toBe("Tuesdays at 7:30 PM");
  });

  it("is not a pattern with one occurrence (unknown recurrence)", () => {
    expect(seriesPattern([tuesday("02")])).toBeNull();
    expect(seriesPattern([])).toBeNull();
  });

  it("does not count a cancelled date", () => {
    expect(seriesPattern([tuesday("02"), tuesday("09"), { ...tuesday("16"), status: "cancelled" }])?.count).toBe(2);
    // Two cancelled rows and one live row are not a pattern.
    expect(seriesPattern([tuesday("02"), { ...tuesday("09"), status: "cancelled" }, { ...tuesday("16"), status: "cancelled" }])).toBeNull();
  });

  it("reports no pattern when the dates disagree evenly", () => {
    const tue = [tuesday("02"), tuesday("09")];
    const fri = [
      { id: "f1", event_date: "2026-12-04T00:30:00Z", status: "approved" },
      { id: "f2", event_date: "2026-12-11T00:30:00Z", status: "approved" },
    ];
    expect(seriesPattern([...tue, ...fri])).toBeNull();
  });
});

describe("upcomingOccurrences", () => {
  const now = new Date("2026-12-05T00:00:00Z");

  it("keeps distinct upcoming dates, soonest first", () => {
    const rows = upcomingOccurrences([tuesday("15", "b"), tuesday("08", "a")], now);
    expect(rows.map((row) => row.id)).toEqual(["a", "b"]);
  });

  it("drops past dates, a cancelled date and a duplicate id", () => {
    const rows = upcomingOccurrences(
      [
        tuesday("01", "past"),
        { ...tuesday("08", "cancelled"), status: "cancelled" },
        tuesday("15", "dup"),
        tuesday("15", "dup"),
        { ...tuesday("22", "pending"), status: "pending" },
      ],
      now
    );
    expect(rows.map((row) => row.id)).toEqual(["dup"]);
  });

  it("is empty when nothing is upcoming", () => {
    expect(upcomingOccurrences([tuesday("02")], now)).toEqual([]);
  });
});
