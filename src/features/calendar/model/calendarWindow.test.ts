import "temporal-polyfill/global";
import { describe, expect, it } from "vitest";
import { eventsInWindow, nextPopulatedDate, weekendWindow, windowRange } from "./calendarWindow";

const day = (value: string) => Temporal.PlainDate.from(value);
const at = (date: string, time = "20:00:00") => ({ start: `${date} ${time}` });

describe("windowRange", () => {
  it("keeps tonight to today, including the last minute of the day", () => {
    const today = day("2026-12-12");
    expect(windowRange("tonight", today)).toEqual({ start: today, end: today });
  });

  it("runs Saturday through Sunday from any day of the week", () => {
    expect(weekendWindow(day("2026-12-12"))).toEqual({ start: day("2026-12-12"), end: day("2026-12-13") });
    expect(weekendWindow(day("2026-12-13"))).toEqual({ start: day("2026-12-19"), end: day("2026-12-20") });
    expect(weekendWindow(day("2026-12-14"))).toEqual({ start: day("2026-12-19"), end: day("2026-12-20") });
    expect(weekendWindow(day("2026-12-18"))).toEqual({ start: day("2026-12-19"), end: day("2026-12-20") });
  });
});

describe("eventsInWindow", () => {
  const events = [
    at("2026-12-11"), // yesterday
    at("2026-12-12", "19:00:00"), // tonight, early
    at("2026-12-12", "23:59:00"), // tonight, boundary
    at("2026-12-13", "00:00:00"), // tomorrow, boundary
    at("2026-12-19"), // next weekend
  ];

  it("matches the display day at the boundary and never includes another day", () => {
    expect(eventsInWindow(events, "tonight", day("2026-12-12")).map((event) => event.start)).toEqual([
      "2026-12-12 19:00:00",
      "2026-12-12 23:59:00",
    ]);
    expect(eventsInWindow(events, "weekend", day("2026-12-12")).map((event) => event.start)).toEqual(
      ["2026-12-12 19:00:00", "2026-12-12 23:59:00", "2026-12-13 00:00:00"]
    );
  });

  it("orders by start time, not by input order", () => {
    const shuffled = [at("2026-12-12", "22:00:00"), at("2026-12-12", "18:00:00")];
    expect(eventsInWindow(shuffled, "tonight", day("2026-12-12"))[0].start).toBe("2026-12-12 18:00:00");
  });
});

describe("nextPopulatedDate", () => {
  const events = [at("2026-12-12"), at("2026-12-20"), at("2026-12-25")];

  it("names the first listed day after the window", () => {
    expect(nextPopulatedDate(events, "tonight", day("2026-12-12"))).toEqual(day("2026-12-20"));
    expect(nextPopulatedDate(events, "weekend", day("2026-12-12"))).toEqual(day("2026-12-20"));
  });

  it("returns null when nothing is listed later, so the empty state promises nothing", () => {
    expect(nextPopulatedDate(events, "tonight", day("2026-12-26"))).toBeNull();
    expect(nextPopulatedDate([], "weekend", day("2026-12-12"))).toBeNull();
  });
});
