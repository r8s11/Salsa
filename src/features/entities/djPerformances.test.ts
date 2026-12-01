import "temporal-polyfill/global";
import { describe, expect, it } from "vitest";
import { performancePlace, performanceWhen, WEEKLY_REPEATS } from "./djPerformances";
import type { DjPerformance } from "./model";

const base: DjPerformance = {
  id: "e1", slug: "thursday-social", title: "Thursday Social", event_date: "2026-10-29T01:00:00Z", recurrence: "weekly",
  event_types: ["social"], image_url: null, city: "new-york-city", city_name: "New York City", sublocation: "bronx",
  neighborhood: null, location: "Back room", venue_time_zone: "America/New_York", venue: { name: "Gold Room", slug: "gold-room", city: "new-york-city" },
};

describe("performanceWhen", () => {
  it("keeps a weekly night at the same local time across the DST change", () => {
    // Wed 9 PM EDT on Oct 28; DST ends Nov 1, so the next Wed is 9 PM EST (02:00Z).
    const when = performanceWhen(base, "upcoming", Temporal.Instant.from("2026-11-02T12:00:00Z"));
    expect(when?.weekly).toBe(true);
    expect(when?.at.toInstant().toString()).toBe("2026-11-05T02:00:00Z");
    expect(when?.at.hour).toBe(21);
  });

  it("stops after the calendar's 12 weekly repeats", () => {
    const last = Temporal.Instant.from(base.event_date).toZonedDateTimeISO("America/New_York").add({ weeks: WEEKLY_REPEATS });
    expect(performanceWhen(base, "upcoming", last.toInstant())?.at.toInstant().equals(last.toInstant())).toBe(true);
    expect(performanceWhen(base, "upcoming", last.toInstant().add({ minutes: 1 }))).toBeNull();
    expect(performanceWhen(base, "past")?.at.toInstant().equals(last.toInstant())).toBe(true);
  });

  it("shows a one-off night at its own instant in the venue's zone", () => {
    const when = performanceWhen({ ...base, recurrence: null, venue_time_zone: "America/Los_Angeles", city: "los-angeles" }, "upcoming", Temporal.Instant.from("2030-01-01T00:00:00Z"));
    expect(when?.weekly).toBe(false);
    expect(when?.zone).toBe("America/Los_Angeles");
    expect(when?.at.toInstant().toString()).toBe(base.event_date);
  });
});

describe("performancePlace", () => {
  it("names the canonical venue, borough and metro", () => {
    expect(performancePlace(base)).toBe("Gold Room · The Bronx, New York City");
    expect(performancePlace({ ...base, venue: null, sublocation: null })).toBe("Back room · New York City");
  });
});
