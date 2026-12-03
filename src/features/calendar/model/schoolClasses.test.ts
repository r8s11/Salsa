import "temporal-polyfill/global";
import { describe, it, expect } from "vitest";
import {
  upcomingClassDates,
  expandSchoolClass,
  schoolClassesToCalendarEvents,
} from "./schoolClasses";
import type { PublicSchoolClass } from "../../workspaces/model";

const bostonClass: PublicSchoolClass = {
  id: "class-1",
  series_id: "series-1",
  school_id: "school-1",
  school_slug: "ritmo-vivo",
  title: "Salsa On2",
  weekday: 2, // Tuesday
  start_time: "19:00",
  duration_minutes: 60,
  location: "Studio B",
  city: "boston",
};

describe("upcomingClassDates", () => {
  it("includes a class meeting today and steps weekly", () => {
    // 2026-12-01 is a Tuesday (ISO weekday 2).
    const dates = upcomingClassDates(2, Temporal.PlainDate.from("2026-12-01"), 3);
    expect(dates.map((d) => d.toString())).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-15",
    ]);
  });

  it("rolls a class whose weekday already passed to next week", () => {
    // 2026-12-03 is a Thursday (ISO weekday 4); a Tuesday class is next week.
    const dates = upcomingClassDates(2, Temporal.PlainDate.from("2026-12-03"), 2);
    expect(dates.map((d) => d.toString())).toEqual(["2026-12-08", "2026-12-15"]);
  });
});

describe("expandSchoolClass", () => {
  it("produces one occurrence per date with a stable (series_id, local date) key", () => {
    const occurrences = expandSchoolClass(bostonClass, Temporal.PlainDate.from("2026-12-01"), 3);
    expect(occurrences).toHaveLength(3);
    expect(occurrences.map((o) => o.key)).toEqual([
      "series-1:2026-12-01",
      "series-1:2026-12-08",
      "series-1:2026-12-15",
    ]);
  });

  it("keeps 7 p.m. local across the New York fall-back (Nov 1 2026)", () => {
    // Tuesdays around the Nov 1 2026 DST boundary: Oct 27 and Nov 3.
    const occurrences = expandSchoolClass(bostonClass, Temporal.PlainDate.from("2026-10-27"), 2);
    expect(occurrences.map((o) => o.start)).toEqual([
      "2026-10-27 19:00",
      "2026-11-03 19:00",
    ]);
    // The UTC instant moves (5h vs 4h offset) but the local wall clock does not.
    const offsets = occurrences.map((o) =>
      Temporal.PlainDateTime.from(o.start.replace(" ", "T"))
        .toZonedDateTime(o.timeZone)
        .offsetNanoseconds.toString()
    );
    expect(offsets[0]).not.toEqual(offsets[1]);
  });

  it("carries the school slug so the calendar can open the owning profile", () => {
    const [occurrence] = expandSchoolClass(bostonClass, Temporal.PlainDate.from("2026-12-01"), 1);
    expect(occurrence.schoolSlug).toBe("ritmo-vivo");
  });
});

describe("schoolClassesToCalendarEvents", () => {
  it("emits class events keyed by the occurrence, one per date", () => {
    const events = schoolClassesToCalendarEvents(
      [bostonClass],
      Temporal.PlainDate.from("2026-12-01"),
      12
    );
    expect(events).toHaveLength(12);
    expect(events[0]).toMatchObject({
      id: "series-1:2026-12-01",
      sourceEventId: "series-1:2026-12-01",
      calendarId: "class",
      schoolSlug: "ritmo-vivo",
    });
  });
});