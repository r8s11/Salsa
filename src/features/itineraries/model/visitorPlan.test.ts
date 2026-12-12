import "temporal-polyfill/global";
import { describe, expect, it } from "vitest";
import { buildVisitorPlan, type VisitorPlanEvent } from "./visitorPlan.mjs";

const zone = (iso: string) => Temporal.Instant.from(iso).toZonedDateTimeISO("America/New_York");
const event = (id: string, date: string, extra: Partial<VisitorPlanEvent> = {}): VisitorPlanEvent => ({
  id,
  title: `Event ${id}`,
  event_date: date,
  location: null,
  ...extra,
});

describe("buildVisitorPlan", () => {
  // Saturday Dec 12, 2026, 6 PM Eastern.
  const now = zone("2026-12-12T23:00:00Z");

  it("splits the next 48 hours into today and tomorrow in the metro zone", () => {
    const plan = buildVisitorPlan([], now);
    expect(plan.days.map((day) => day.date)).toEqual(["2026-12-12", "2026-12-13"]);
    expect(plan.generatedFor).toBe("2026-12-12");
    expect(plan.empty).toBe(true);
  });

  it("puts a late-night event on the day it starts there, not the next day", () => {
    // Sunday 00:30 Eastern is still the Saturday night out, but its date is Sunday.
    const plan = buildVisitorPlan([event("late", "2026-12-13T05:30:00Z")], now);
    expect(plan.days[0].stops).toHaveLength(0);
    expect(plan.days[1].stops.map((stop) => stop.id)).toEqual(["late"]);
    expect(plan.days[1].stops[0].timeLabel).toBe("12:30 AM");
  });

  it("keeps only events inside the window, in order", () => {
    const plan = buildVisitorPlan(
      [
        event("past", "2026-12-12T22:00:00Z"), // an hour ago
        event("later", "2026-12-13T02:00:00Z"),
        event("sooner", "2026-12-13T00:00:00Z"),
        event("too-far", "2026-12-15T02:00:00Z"), // beyond 48 hours
      ],
      now
    );
    expect(plan.days.flatMap((day) => day.stops.map((stop) => stop.id))).toEqual(["sooner", "later"]);
  });

  it("never lists a non-approved record, even if one is passed", () => {
    const statuses: Record<string, string> = { pending: "pending" };
    const plan = buildVisitorPlan(
      [event("pending", "2026-12-13T00:00:00Z")],
      now,
      (row) => statuses[row.id] ?? null
    );
    expect(plan.empty).toBe(true);
  });

  it("shows a price note only when the record has one, and a venue only when known", () => {
    // Tomorrow evening Eastern: Dec 13, 7 PM, 8 PM and 9 PM.
    const plan = buildVisitorPlan(
      [
        event("free", "2026-12-14T00:00:00Z", { price_type: "free", location: "Club A" }),
        event("paid", "2026-12-14T01:00:00Z", { price_type: "paid", price_amount: 15 }),
        event("unknown", "2026-12-14T02:00:00Z"),
      ],
      now
    );
    const stops = plan.days[1].stops;
    expect(stops[0].priceNote).toBe("Free");
    expect(stops[0].venue).toBe("Club A");
    expect(stops[1].priceNote).toBe("$15");
    expect(stops[1].venue).toBeNull();
    expect(stops[2].priceNote).toBeNull();
  });
});
