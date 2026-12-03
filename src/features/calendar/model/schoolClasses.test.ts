import "temporal-polyfill/global";
import { describe, it, expect } from "vitest";
import {
  resolveClassDate,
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
      id: "series-1_2026-12-01",
      sourceEventId: "series-1:2026-12-01",
      calendarId: "class",
      schoolSlug: "ritmo-vivo",
    });
  });
});

describe("class changes: one date versus this and later dates", () => {
  // Tuesdays from 2026-12-01: 12-01, 12-08, 12-15, 12-22, 12-29.
  const from = Temporal.PlainDate.from("2026-12-01");
  const withChanges = (changes: NonNullable<PublicSchoolClass["changes"]>): PublicSchoolClass => ({
    ...bostonClass,
    changes,
  });
  const starts = (cls: PublicSchoolClass, count = 5) =>
    expandSchoolClass(cls, from, count).map((o) => `${o.date} ${o.start.slice(11)}`);

  it("cancelling one Tuesday leaves the dates either side unchanged", () => {
    const cls = withChanges([{ local_date: "2026-12-15", scope: "occurrence", changes: { cancelled: true } }]);
    expect(expandSchoolClass(cls, from, 5).map((o) => o.date)).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-22",
      "2026-12-29",
    ]);
    // The timetable keeps the cancelled date visible so it can be restored.
    const all = expandSchoolClass(cls, from, 5, { includeCancelled: true });
    expect(all.find((o) => o.date === "2026-12-15")?.cancelled).toBe(true);
    expect(all.find((o) => o.date === "2026-12-08")?.cancelled).toBe(false);
  });

  it("a time change from a later Tuesday leaves earlier dates alone and applies the boundary once", () => {
    const cls = withChanges([{ local_date: "2026-12-15", scope: "future", changes: { start_time: "20:00" } }]);
    expect(starts(cls)).toEqual([
      "2026-12-01 19:00",
      "2026-12-08 19:00",
      "2026-12-15 20:00",
      "2026-12-22 20:00",
      "2026-12-29 20:00",
    ]);
    expect(expandSchoolClass(cls, from, 5).filter((o) => o.date === "2026-12-15")).toHaveLength(1);
  });

  it("keeps a later explicit single-date exception through a future change", () => {
    const cls = withChanges([
      { local_date: "2026-12-15", scope: "future", changes: { start_time: "20:00" } },
      { local_date: "2026-12-22", scope: "occurrence", changes: { start_time: "18:30", room: "Studio C" } },
    ]);
    expect(starts(cls)).toEqual([
      "2026-12-01 19:00",
      "2026-12-08 19:00",
      "2026-12-15 20:00",
      "2026-12-22 18:30",
      "2026-12-29 20:00",
    ]);
    expect(resolveClassDate(cls, "2026-12-22").room).toBe("Studio C");
    expect(resolveClassDate(cls, "2026-12-29").room).toBeNull();
  });

  it("a later future change takes over from an earlier one", () => {
    const cls = withChanges([
      { local_date: "2026-12-08", scope: "future", changes: { start_time: "20:00", room: "Studio A" } },
      { local_date: "2026-12-22", scope: "future", changes: { start_time: "17:00" } },
    ]);
    expect(resolveClassDate(cls, "2026-12-15")).toMatchObject({ start_time: "20:00", room: "Studio A" });
    expect(resolveClassDate(cls, "2026-12-29")).toMatchObject({ start_time: "17:00", room: "Studio A" });
  });

  it("keeps the occurrence key stable and the local hour across the March DST change", () => {
    const cls = withChanges([{ local_date: "2027-03-02", scope: "future", changes: { start_time: "19:30" } }]);
    const rows = expandSchoolClass(cls, Temporal.PlainDate.from("2027-03-02"), 3);
    expect(rows.map((o) => o.key)).toEqual(["series-1:2027-03-02", "series-1:2027-03-09", "series-1:2027-03-16"]);
    expect(rows.map((o) => o.start.slice(11))).toEqual(["19:30", "19:30", "19:30"]);
  });

  it("skip leaves out the change being edited", () => {
    const cls = withChanges([{ local_date: "2026-12-15", scope: "future", changes: { start_time: "20:00" } }]);
    expect(resolveClassDate(cls, "2026-12-15", { scope: "future", local_date: "2026-12-15" }).start_time).toBe("19:00");
  });
});

describe("calendar event ids", () => {
  it("are valid CSS identifier characters while the occurrence key keeps its colon", () => {
    const events = schoolClassesToCalendarEvents([bostonClass], Temporal.PlainDate.from("2026-12-01"), 2);
    expect(String(events[0].id)).toBe("series-1_2026-12-01");
    expect(events[0].sourceEventId).toBe("series-1:2026-12-01");
    expect(events.every((e) => !String(e.id).includes(":"))).toBe(true);
  });
});
