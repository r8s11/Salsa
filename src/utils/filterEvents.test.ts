import { describe, expect, it } from "vitest";
import { filterEventsByPrice, filterEventsByType } from "./filterEvents";
import type { ScheduleXEvent } from "../types/events";

const event = (id: string, priceType?: "free" | "paid", types: string[] = ["social"]): ScheduleXEvent =>
  ({ id, title: id, start: "2026-12-05 22:00", end: "2026-12-06 02:00", eventTypes: types, priceType } as unknown as ScheduleXEvent);

const events = [event("free", "free"), event("paid", "paid"), event("unknown"), event("free-class", "free", ["class"])];

describe("filterEventsByPrice", () => {
  it("keeps only events explicitly marked free", () => {
    expect(filterEventsByPrice(events, "free").map((e) => e.id)).toEqual(["free", "free-class"]);
  });

  it("does not treat a missing price as free", () => {
    expect(filterEventsByPrice(events, "free").map((e) => e.id)).not.toContain("unknown");
  });

  it("passes everything through for the default filter", () => {
    expect(filterEventsByPrice(events, "all")).toHaveLength(events.length);
  });

  it("combines with the type filter", () => {
    const classes = filterEventsByType(events, "class");
    expect(filterEventsByPrice(classes, "free").map((e) => e.id)).toEqual(["free-class"]);
    expect(filterEventsByPrice(classes, "free")).not.toContainEqual(expect.objectContaining({ id: "paid" }));
  });
});