import { describe, it, expect } from "vitest";
import { getUpcomingSeriesDates, generateSeriesOccurrences, resolveSeriesOccurrences, MAX_SERIES_OCCURRENCES } from "./series";

describe("getUpcomingSeriesDates", () => {
  it("returns the next 3 weekly occurrences after the event date", () => {
    const dates = getUpcomingSeriesDates("2026-07-18 20:00");
    expect(dates.map((d) => d.toString())).toEqual([
      "2026-07-25T20:00:00",
      "2026-08-01T20:00:00",
      "2026-08-08T20:00:00",
    ]);
  });

  it("respects a custom count", () => {
    expect(getUpcomingSeriesDates("2026-07-18 20:00", 1)).toHaveLength(1);
  });

  it("preserves wall-clock time across the DST boundary", () => {
    const dates = getUpcomingSeriesDates("2026-10-31 20:00", 2);
    // DST ends 2026-11-01; wall time must stay 20:00
    expect(dates.map((d) => d.toString())).toEqual(["2026-11-07T20:00:00", "2026-11-14T20:00:00"]);
  });
});

describe("getUpcomingSeriesDates weekly options", () => {
  it("keeps only the selected weekdays, in order", () => {
    // 2026-07-18 is a Saturday; ask for Sundays (7) and Saturdays (6).
    const dates = getUpcomingSeriesDates("2026-07-18 20:00", 4, "weekly", { weekdays: [7, 6] });
    expect(dates.map((d) => `${d.dayOfWeek}:${d.toString()}`)).toEqual([
      "7:2026-07-19T20:00:00",
      "6:2026-07-25T20:00:00",
      "7:2026-07-26T20:00:00",
      "6:2026-08-01T20:00:00",
    ]);
  });

  it("stops at the end date", () => {
    const dates = getUpcomingSeriesDates("2026-07-18 20:00", 10, "weekly", { until: "2026-08-08" });
    expect(dates.map((d) => d.toString())).toEqual([
      "2026-07-25T20:00:00",
      "2026-08-01T20:00:00",
      "2026-08-08T20:00:00",
    ]);
  });

  it("returns nothing when the end date is before the first occurrence", () => {
    expect(getUpcomingSeriesDates("2026-07-18 20:00", 3, "weekly", { until: "2026-07-18" })).toEqual([]);
  });

  it("is bounded even when asked for a huge count", () => {
    expect(getUpcomingSeriesDates("2026-07-18 20:00", 100000)).toHaveLength(MAX_SERIES_OCCURRENCES);
  });

  it("ignores weekdays outside 1-7", () => {
    expect(getUpcomingSeriesDates("2026-07-18 20:00", 1, "weekly", { weekdays: [0, 9] }).map((d) => d.dayOfWeek)).toEqual([6]);
  });
});

describe("getUpcomingSeriesDates monthly", () => {
  it("steps by calendar month, keeping the local time", () => {
    expect(
      getUpcomingSeriesDates("2026-01-15 20:00", 3, "monthly").map((d) => d.toString())
    ).toEqual(["2026-02-15T20:00:00", "2026-03-15T20:00:00", "2026-04-15T20:00:00"]);
  });

  it("clamps a 31st to the end of shorter months instead of overflowing", () => {
    expect(
      getUpcomingSeriesDates("2026-01-31 20:00", 2, "monthly").map((d) => d.toString())
    ).toEqual(["2026-02-28T20:00:00", "2026-03-31T20:00:00"]);
  });
});

describe("getUpcomingSeriesDates monthly weekday patterns", () => {
  // 2026-07-04 is a Saturday.
  it("returns the first Saturday of each following month", () => {
    const dates = getUpcomingSeriesDates("2026-07-04 20:00", 3, "monthly", { monthlyWeekday: { weekday: 6, nth: 1 } });
    expect(dates.map((d) => d.toString())).toEqual([
      "2026-08-01T20:00:00",
      "2026-09-05T20:00:00",
      "2026-10-03T20:00:00",
    ]);
  });

  it("returns the last Sunday of each following month", () => {
    const dates = getUpcomingSeriesDates("2026-07-05 20:00", 2, "monthly", { monthlyWeekday: { weekday: 7, nth: -1 } });
    expect(dates.map((d) => d.toString())).toEqual(["2026-08-30T20:00:00", "2026-09-27T20:00:00"]);
  });

  it("skips a month with no fifth occurrence instead of overflowing into the next", () => {
    // A 5th Monday does not exist in every month; nth is capped at 4, so a 4th Monday is used.
    const dates = getUpcomingSeriesDates("2026-07-27 20:00", 3, "monthly", { monthlyWeekday: { weekday: 1, nth: 4 } });
    expect(dates.map((d) => d.toString())).toEqual([
      "2026-08-24T20:00:00",
      "2026-09-28T20:00:00",
      "2026-10-26T20:00:00",
    ]);
  });

  it("rejects a monthly weekday pattern with weekly recurrence", () => {
    expect(() => getUpcomingSeriesDates("2026-07-04 20:00", 3, "weekly", { monthlyWeekday: { weekday: 6, nth: 1 } }))
      .toThrow(/monthly recurrence/);
  });

  it("rejects an impossible weekday pattern", () => {
    expect(() => getUpcomingSeriesDates("2026-07-04 20:00", 3, "monthly", { monthlyWeekday: { weekday: 9, nth: 1 } }))
      .toThrow(/weekday/);
  });
});

describe("resolveSeriesOccurrences", () => {
  // Saturdays from 2026-07-18: 25 Jul, 1 Aug, 8 Aug, ...
  it("skips one date and keeps the rest of the series", () => {
    const dates = resolveSeriesOccurrences("2026-07-18 20:00", "America/New_York", 4, "weekly", { exceptions: { "2026-08-01": null } });
    expect(dates.map((d) => d.local.toString())).toEqual([
      "2026-07-25T20:00:00",
      "2026-08-08T20:00:00",
      "2026-08-15T20:00:00",
      "2026-08-22T20:00:00",
    ]);
  });

  it("moves one date without changing any other", () => {
    const dates = resolveSeriesOccurrences("2026-07-18 20:00", "America/New_York", 3, "weekly", {
      exceptions: { "2026-08-01": { date: "2026-08-02", time: "18:30" } },
    });
    expect(dates.map((d) => `${d.local.toString()}:${d.moved}`)).toEqual([
      "2026-07-25T20:00:00:false",
      "2026-08-02T18:30:00:true",
      "2026-08-08T20:00:00:false",
    ]);
  });

  it("returns dates in order after a move", () => {
    const dates = resolveSeriesOccurrences("2026-07-18 20:00", "America/New_York", 3, "weekly", {
      exceptions: { "2026-08-01": { date: "2026-07-20" } },
    });
    expect(dates.map((d) => d.local.toString())).toEqual([
      "2026-07-20T20:00:00",
      "2026-07-25T20:00:00",
      "2026-08-08T20:00:00",
    ]);
  });

  it("anchors a moved date to the series zone", () => {
    const dates = resolveSeriesOccurrences("2026-10-24 20:00", "America/New_York", 2, "weekly", {
      exceptions: { "2026-11-07": { time: "21:00" } },
    });
    expect(dates.every((d) => d.timeZone === "America/New_York")).toBe(true);
    expect(dates[1].local.toString()).toBe("2026-11-07T21:00:00");
  });

  it("leaves everything as generated with no exceptions", () => {
    const plain = generateSeriesOccurrences("2026-07-18 20:00", "America/New_York", 3);
    const resolved = resolveSeriesOccurrences("2026-07-18 20:00", "America/New_York", 3);
    expect(resolved.map((d) => d.local.toString())).toEqual(plain.map((d) => d.local.toString()));
    expect(resolved.every((d) => d.moved === false)).toBe(true);
  });
});

describe("scoped series edits", () => {
  // Saturdays from 2026-07-18: 25 Jul, 1 Aug, 8 Aug, 15 Aug.
  it("a future-scope change applies from its date onward, keeping earlier dates", () => {
    const dates = resolveSeriesOccurrences("2026-07-18 20:00", "America/New_York", 4, "weekly", {
      exceptions: { "2026-08-01": { time: "18:00", scope: "future" } },
    });
    expect(dates.map((d) => d.local.toString())).toEqual([
      "2026-07-25T20:00:00",
      "2026-08-01T18:00:00",
      "2026-08-08T18:00:00",
      "2026-08-15T18:00:00",
    ]);
  });

  it("a single-date change wins over a future change on that date only", () => {
    const dates = resolveSeriesOccurrences("2026-07-18 20:00", "America/New_York", 4, "weekly", {
      exceptions: {
        "2026-08-01": { time: "18:00", scope: "future" },
        "2026-08-08": { time: "21:30" },
      },
    });
    expect(dates.map((d) => d.local.toString())).toEqual([
      "2026-07-25T20:00:00",
      "2026-08-01T18:00:00",
      "2026-08-08T21:30:00",
      "2026-08-15T18:00:00",
    ]);
  });

  it("a later future change overrides an earlier one from its date", () => {
    const dates = resolveSeriesOccurrences("2026-07-18 20:00", "America/New_York", 4, "weekly", {
      exceptions: {
        "2026-08-01": { time: "18:00", scope: "future" },
        "2026-08-08": { time: "19:00", scope: "future" },
      },
    });
    expect(dates.map((d) => d.local.toString())).toEqual([
      "2026-07-25T20:00:00",
      "2026-08-01T18:00:00",
      "2026-08-08T19:00:00",
      "2026-08-15T19:00:00",
    ]);
  });
});

describe("recurring options across DST", () => {
  it("keeps 20:00 local for selected weekdays across fall-back, while the UTC hour moves", () => {
    // US DST ends 2026-11-01. Saturdays before and after stay at 20:00 local.
    const dates = generateSeriesOccurrences("2026-10-24 20:00", "America/New_York", 3, "weekly", { weekdays: [6] });
    expect(dates.map((d) => d.zoned.hour)).toEqual([20, 20, 20]);
    // The offset changes at the boundary (the UTC instant moves by an hour),
    // while the local hour stays 20:00: that is the invariant being tested.
    expect(new Set(dates.map((d) => d.zoned.offset)).size).toBeGreaterThan(1);
  });

  it("keeps 20:00 local for a first-Saturday pattern across spring-forward", () => {
    // US DST starts 2026-03-08; the 1st Saturday in March 2026 is the 7th.
    const dates = generateSeriesOccurrences("2026-02-07 20:00", "America/New_York", 3, "monthly", { monthlyWeekday: { weekday: 6, nth: 1 } });
    expect(dates.map((d) => d.zoned.hour)).toEqual([20, 20, 20]);
    expect(dates.map((d) => d.zoned.offset)).toEqual(["-05:00", "-04:00", "-04:00"]);
  });

  it("uses the event's own zone, not New York, for a weekday pattern", () => {
    const dates = generateSeriesOccurrences("2026-10-24 20:00", "Europe/London", 2, "weekly", { weekdays: [6] });
    expect(dates.every((d) => d.timeZone === "Europe/London" && d.zoned.hour === 20)).toBe(true);
  });
});

describe("generateSeriesOccurrences", () => {
  it.each([
    ["NYC", "America/New_York", "-04:00"],
    ["Boston", "America/New_York", "-04:00"],
    ["Chicago", "America/Chicago", "-05:00"],
    ["Los Angeles", "America/Los_Angeles", "-07:00"],
    ["London", "Europe/London", "+01:00"],
  ])("%s weekly series is anchored to %s with the right offset", (_city, zone, offset) => {
    const [first] = generateSeriesOccurrences("2026-07-18 20:00", zone, 1);
    expect(first.timeZone).toBe(zone);
    expect(first.zoned.timeZoneId).toBe(zone);
    expect(first.zoned.offset).toBe(offset);
    expect(first.zoned.hour).toBe(20);
  });

  it("gives every occurrence the parent zone", () => {
    const occurrences = generateSeriesOccurrences("2026-07-18 20:00", "America/Chicago", 6);
    expect(occurrences).toHaveLength(6);
    expect(new Set(occurrences.map((o) => o.timeZone))).toEqual(new Set(["America/Chicago"]));
  });

  it("keeps 20:00 local when New York falls back (Nov 1 2026), while the UTC hour moves", () => {
    const [beforeFallBack, afterFallBack] = generateSeriesOccurrences(
      "2026-10-25 20:00",
      "America/New_York",
      2
    );
    // Nov 1 20:00 EDT->EST boundary: weekly step lands on Nov 1 and Nov 8.
    expect(beforeFallBack.local.toString()).toBe("2026-11-01T20:00:00");
    expect(afterFallBack.local.toString()).toBe("2026-11-08T20:00:00");
    expect(beforeFallBack.zoned.hour).toBe(20);
    expect(afterFallBack.zoned.hour).toBe(20);
    expect(beforeFallBack.zoned.offset).toBe("-05:00");
    expect(beforeFallBack.zoned.toInstant().toString()).toBe("2026-11-02T01:00:00Z");
  });

  it("keeps 20:00 local across spring-forward (Mar 8 2026) for Los Angeles", () => {
    const [beforeSpring, afterSpring] = generateSeriesOccurrences(
      "2026-03-01 20:00",
      "America/Los_Angeles",
      2
    );
    expect(beforeSpring.local.toString()).toBe("2026-03-08T20:00:00");
    expect(beforeSpring.zoned.offset).toBe("-07:00");
    expect(afterSpring.zoned.hour).toBe(20);
    expect(afterSpring.zoned.toInstant().toString()).toBe("2026-03-16T03:00:00Z");
  });

  it("follows the event's own zone's DST, not New York's (London changes on a different weekend)", () => {
    // US is already on DST on Mar 22 while London has not sprung forward yet (Mar 29).
    const [london] = generateSeriesOccurrences("2026-03-22 20:00", "Europe/London", 1);
    expect(london.local.toString()).toBe("2026-03-29T20:00:00");
    expect(london.zoned.offset).toBe("+01:00");
    const [newYork] = generateSeriesOccurrences("2026-03-22 20:00", "America/New_York", 1);
    expect(newYork.zoned.offset).toBe("-04:00");
    expect(london.zoned.toInstant().toString()).not.toBe(newYork.zoned.toInstant().toString());
  });

  it("moves a wall time skipped by spring-forward to the next valid instant", () => {
    // 02:30 does not exist on Mar 8 2026 in New York.
    const [skipped] = generateSeriesOccurrences("2026-03-01 02:30", "America/New_York", 1);
    expect(skipped.local.toString()).toBe("2026-03-08T02:30:00");
    expect(skipped.zoned.hour).toBe(3);
    expect(skipped.zoned.toInstant().toString()).toBe("2026-03-08T07:30:00Z");
  });

  it("supports monthly series in the series zone", () => {
    const occurrences = generateSeriesOccurrences("2026-10-15 19:30", "America/Chicago", 3, "monthly");
    expect(occurrences.map((o) => o.local.toString())).toEqual([
      "2026-11-15T19:30:00",
      "2026-12-15T19:30:00",
      "2027-01-15T19:30:00",
    ]);
    expect(occurrences.every((o) => o.zoned.hour === 19 && o.zoned.minute === 30)).toBe(true);
  });

  it("throws a helpful error for a missing zone rather than defaulting to UTC", () => {
    expect(() => generateSeriesOccurrences("2026-07-18 20:00", null)).toThrow(/no time zone/i);
    expect(() => generateSeriesOccurrences("2026-07-18 20:00", "  ")).toThrow(/no time zone/i);
  });

  it("throws a helpful error for an invalid zone and names it", () => {
    expect(() => generateSeriesOccurrences("2026-07-18 20:00", "Mars/Olympus")).toThrow(
      /Mars\/Olympus.*IANA/s
    );
    expect(() => generateSeriesOccurrences("2026-07-18 20:00", "-05:00")).toThrow(/not a valid time zone/);
  });
});
