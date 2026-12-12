// What an event URL that no longer resolves should do. One rule for the
// prerenderer and the client router: an expired night is never shown as
// current, and the visitor always has one click to a live page.
// Pure and DOM-free so both sides can call it and a test can pin it.

export type EventRecovery =
  | { kind: "redirect"; to: string; label: string }
  | { kind: "not-found"; calendar: string; label: string };

const CALENDAR = "/calendar";

/**
 * `seriesSlug` and `citySlug` come from the public row when it still exists, so
 * a real successor is preferred over the calendar. Nothing is guessed: without
 * a known series or city the answer is a clear not-found with the calendar.
 * Both prefixes are the same public routes the sitemap uses.
 */
export function eventRecovery({
  seriesSlug,
  citySlug,
}: {
  seriesSlug?: string | null;
  citySlug?: string | null;
}): EventRecovery {
  const series = (seriesSlug ?? "").trim();
  if (series) {
    return { kind: "redirect", to: `/series/${encodeURIComponent(series)}`, label: "See this series" };
  }
  const city = (citySlug ?? "").trim();
  if (city) {
    return { kind: "redirect", to: `/events/${encodeURIComponent(city)}`, label: "See this city's events" };
  }
  return { kind: "not-found", calendar: CALENDAR, label: "Browse the calendar" };
}
