import { describe, expect, it } from "vitest";
import { filterEventsByPrice, filterEventsByType } from "./filterEvents";
import { ScheduleXEvent } from "../types/events";

const make = (id: number, calendarId: ScheduleXEvent["calendarId"]): ScheduleXEvent => ({
  id,
  title: `Event ${id}`,
  start: "2026-07-18 20:00",
  end: "2026-07-18 22:00",
  calendarId,
});

const events = [
  make(1, "social"),
  make(2, "class"),
  make(3, "workshop"),
  make(4, "social"),
  make(5, "live_music"),
];

describe("filterEventsByType", () => {
  it("returns all events for the 'all' filter", () => {
    expect(filterEventsByType(events, "all")).toHaveLength(5);
  });

  it("matches any of an event's categories", () => {
    expect(filterEventsByType(events, "social").map((e) => e.id)).toEqual([1, 4]);
    expect(filterEventsByType(events, "class").map((e) => e.id)).toEqual([2]);
  });
});

const priced = (id: string, priceType?: "free" | "paid", calendarId: ScheduleXEvent["calendarId"] = "social") =>
  ({ ...make(1, calendarId), id, title: id, priceType } as unknown as ScheduleXEvent);

const priceEvents = [
  priced("free", "free"),
  priced("paid", "paid"),
  priced("unknown"),
  priced("free-class", "free", "class"),
];

describe("filterEventsByPrice", () => {
  it("keeps only events explicitly marked free", () => {
    expect(filterEventsByPrice(priceEvents, "free").map((e) => e.id)).toEqual(["free", "free-class"]);
  });

  it("does not treat a missing price as free", () => {
    expect(filterEventsByPrice(priceEvents, "free").map((e) => e.id)).not.toContain("unknown");
  });

  it("passes everything through for the default filter", () => {
    expect(filterEventsByPrice(priceEvents, "all")).toHaveLength(priceEvents.length);
  });

  it("combines with the type filter", () => {
    const classes = filterEventsByType(priceEvents, "class");
    expect(filterEventsByPrice(classes, "free").map((e) => e.id)).toEqual(["free-class"]);
    expect(filterEventsByPrice(classes, "free").map((e) => e.id)).not.toContain("paid");
  });
});