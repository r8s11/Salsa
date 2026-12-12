import { describe, expect, it } from "vitest";
import { eventRecovery } from "./eventRecovery";

describe("eventRecovery", () => {
  it("prefers the series page when the event belongs to a series", () => {
    expect(eventRecovery({ seriesSlug: "salsa-tuesdays", citySlug: "boston" })).toEqual({
      kind: "redirect",
      to: "/series/salsa-tuesdays",
      label: "See this series",
    });
  });

  it("falls back to the city page", () => {
    expect(eventRecovery({ citySlug: "new-york-city" })).toEqual({
      kind: "redirect",
      to: "/events/new-york-city",
      label: "See this city's events",
    });
  });

  it("gives a clear not-found with the calendar when nothing is known", () => {
    expect(eventRecovery({})).toEqual({
      kind: "not-found",
      calendar: "/calendar",
      label: "Browse the calendar",
    });
    expect(eventRecovery({ seriesSlug: "   ", citySlug: null })).toEqual({
      kind: "not-found",
      calendar: "/calendar",
      label: "Browse the calendar",
    });
  });

  it("encodes a slug rather than trusting it in a path", () => {
    expect(eventRecovery({ seriesSlug: "a b/c" })).toMatchObject({ to: "/series/a%20b%2Fc" });
  });
});
