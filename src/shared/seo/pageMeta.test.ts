import { describe, expect, it } from "vitest";
import {
  entityMetaDescription,
  entityMetaTitle,
  eventClockLabel,
  eventDayLabel,
  eventMetaDescription,
  eventMetaTitle,
} from "./pageMeta.mjs";

const SUFFIX = " | Salsa Segura";
const TITLE_LIMIT = 59 - SUFFIX.length;

const night = (over: Record<string, unknown> = {}) => ({
  title: "Latin Mondays",
  event_date: "2026-12-14T23:00:00+00:00",
  location: "The Copper Room",
  ...over,
});

const bounded = (title: string) => title.length <= TITLE_LIMIT && !title.includes("  ");

describe("event titles", () => {
  it("separates two occurrences of one series", () => {
    const first = eventMetaTitle(night());
    const second = eventMetaTitle(night({ event_date: "2026-12-21T23:00:00+00:00" }));
    expect(first).not.toBe(second);
    expect(first.startsWith("Latin Mondays")).toBe(true);
    expect(second.startsWith("Latin Mondays")).toBe(true);
  });

  it("names the night, its own day and its start time", () => {
    expect(eventMetaTitle(night())).toBe(
      `Latin Mondays · ${eventDayLabel(night().event_date)}, ${eventClockLabel(night().event_date)}`
    );
    expect(eventDayLabel("2026-12-13T18:00:00-05:00")).toBe("Sun, Dec 13");
    expect(eventClockLabel("2026-12-13T18:00:00-05:00")).toBe("6:00 PM");
  });

  it("separates two events with one name on one day by their start time", () => {
    const early = eventMetaTitle(night({ event_date: "2026-12-15T00:00:00+00:00" }));
    const late = eventMetaTitle(night({ event_date: "2026-12-15T00:30:00+00:00" }));
    expect(early).not.toBe(late);
    expect(early.endsWith("7:00 PM")).toBe(true);
    expect(late.endsWith("7:30 PM")).toBe(true);
    expect(eventDayLabel("2026-12-15T00:00:00+00:00")).toBe("Mon, Dec 14");
  });

  it("keeps the date when the name is long and stays under the title limit", () => {
    const title = eventMetaTitle(
      night({ title: "Sounds of the Americas: A Night of Cuban Classics at the Plaza" })
    );
    expect(title.endsWith(`· ${eventDayLabel(night().event_date)}`)).toBe(true);
    expect(bounded(title)).toBe(true);
  });

  it("uses the name alone when the date is unusable", () => {
    expect(eventMetaTitle(night({ event_date: "not a date" }))).toBe("Latin Mondays");
  });

  it("falls back to a generic name only when the event has no title", () => {
    expect(eventMetaTitle({ event_date: night().event_date })).toContain("Dance event");
  });
});

describe("event descriptions", () => {
  it("keeps the page's own description and clips it to the limit", () => {
    const long = "a".repeat(10) + " word".repeat(80);
    const description = eventMetaDescription(night({ description: long }));
    expect(description.length).toBeLessThanOrEqual(154);
    expect(eventMetaDescription(night({ description: " On2 every Monday. " }))).toBe(
      "On2 every Monday."
    );
  });

  it("builds a grounded fallback from the name, the day and the place", () => {
    const description = eventMetaDescription(night());
    expect(description).toContain("Latin Mondays");
    expect(description).toContain(eventDayLabel(night().event_date));
    expect(description).toContain("at The Copper Room");
    expect(description.endsWith("Salsa Segura.")).toBe(true);
  });
});

describe("entity metadata", () => {
  it("separates two listings that share a name", () => {
    const boston = entityMetaTitle({ name: "Havana Nights", kind: "Venue", where: "Boston, MA" });
    const newYork = entityMetaTitle({
      name: "Havana Nights",
      kind: "Venue",
      where: "New York, NY",
    });
    expect(boston).not.toBe(newYork);
    expect(boston).toBe("Havana Nights · Venue in Boston, MA");
  });

  it("carries the kind and stays under the title limit for a long name", () => {
    const title = entityMetaTitle({
      name: "The Boston Latin Dance Academy and Social Club of Cambridge",
      kind: "School",
      where: "Boston, MA",
    });
    expect(title.endsWith("· School in Boston, MA")).toBe(true);
    expect(bounded(title)).toBe(true);
  });

  it("falls back to the kind when the listing has no name", () => {
    expect(entityMetaTitle({ kind: "Organizer" })).toBe("Organizer");
  });

  it("names the listing and its place in the fallback description", () => {
    const description = entityMetaDescription({ name: "Havana Nights", where: "Boston, MA" });
    expect(description.startsWith("Havana Nights in Boston, MA.")).toBe(true);
    expect(description.length).toBeLessThanOrEqual(154);
    expect(entityMetaDescription({ name: "Havana Nights", description: "Weekly social." })).toBe(
      "Weekly social."
    );
  });
});
