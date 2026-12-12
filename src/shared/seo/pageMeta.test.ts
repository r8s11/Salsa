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
    expect(eventDayLabel("2026-12-13T18:00:00-05:00")).toBe("Dec 13, 2026");
    expect(eventClockLabel("2026-12-13T18:00:00-05:00")).toBe("6:00 PM");
  });

  it("separates two events with one name on one day by their start time", () => {
    const early = eventMetaTitle(night({ event_date: "2026-12-15T00:00:00+00:00" }));
    const late = eventMetaTitle(night({ event_date: "2026-12-15T00:30:00+00:00" }));
    expect(early).not.toBe(late);
    expect(early.endsWith("7:00 PM")).toBe(true);
    expect(late.endsWith("7:30 PM")).toBe(true);
    expect(eventDayLabel("2026-12-15T00:00:00+00:00")).toBe("Dec 14, 2026");
  });

  it("keeps a long name whole and gives up its start time, not the name", () => {
    const name = "Sounds of the Americas: A Night of Cuban Classics at the Plaza";
    const title = eventMetaTitle(night({ title: name }));
    expect(title.startsWith(name)).toBe(true);
    expect(title.endsWith(eventDayLabel(night().event_date))).toBe(true);
    expect(title).not.toContain(eventClockLabel(night().event_date));
  });

  it("keeps a whole name so two variants of one series differ", () => {
    const nassau = eventMetaTitle(night({ title: "Socials at Lorenz Dance Studio - Nassau" }));
    const glendale = eventMetaTitle(night({ title: "Socials at Lorenz Dance Studio - Glendale" }));
    const bachata = eventMetaTitle(night({ title: "Yamulee Anniversary - Bachata Shines Class" }));
    const chacha = eventMetaTitle(night({ title: "Yamulee Anniversary - Cha Cha Shines Class" }));
    expect(nassau).not.toBe(glendale);
    expect(bachata).not.toBe(chacha);
    expect(bachata).toContain("Bachata Shines Class");
  });

  it("cuts a name past the ceiling, so every title ends", () => {
    const title = eventMetaTitle(night({ title: "Salsa ".repeat(40).trim() }));
    expect(title.startsWith("Salsa Salsa")).toBe(true);
    expect(title.length).toBeLessThanOrEqual(100 + 3 + 12 + 9);
  });

  it("separates two rows of one series that fall in different years", () => {
    const first = eventMetaTitle(night({ event_date: "2020-09-16T22:00:00+00:00" }));
    const second = eventMetaTitle(night({ event_date: "2026-09-16T22:00:00+00:00" }));
    expect(first).not.toBe(second);
    expect(first).toContain("2020");
    expect(second).toContain("2026");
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
    // The page's own line leads, trimmed, then the page's own facts follow.
    expect(
      eventMetaDescription(night({ description: " On2 every Monday. " }))
    ).toMatch(/^On2 every Monday\. Latin Mondays /);
  });

  it("adds the page's own facts to a line too short to describe it", () => {
    const description = eventMetaDescription(night({ description: "On2 every Monday." }));
    expect(description).toContain("Latin Mondays");
    expect(description).toContain(eventDayLabel(night().event_date));
    expect(description).toContain("at The Copper Room");
    expect(description.length).toBeLessThanOrEqual(154);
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
    const own = entityMetaDescription({ name: "Havana Nights", description: "Weekly social." });
    expect(own.startsWith("Weekly social. Havana Nights.")).toBe(true);
    expect(own.length).toBeLessThanOrEqual(154);
  });

  it("does not repeat a name the listing's own line already carries", () => {
    const description = entityMetaDescription({ name: "Advanced", description: "Advanced dancers." });
    expect(description.startsWith("Advanced dancers.")).toBe(true);
    expect(description.match(/Advanced/g)?.length).toBe(1);
    expect(description.length).toBeGreaterThanOrEqual(40);
  });

  it("adds the listing's name and place to a line too short to describe it", () => {
    const description = entityMetaDescription({ name: "Havana Nights", where: "Boston, MA", description: "Weekly social." });
    expect(description).toContain("Havana Nights in Boston, MA");
    expect(description.length).toBeLessThanOrEqual(154);
  });
});
