// A recurring dance night's page: what repeats, and which real dates exist.
//
// Only what the data supports is said. The pattern line comes from the
// occurrences' own dates (the most common weekday and time), and it is shown
// only when at least two approved occurrences agree. A cancelled occurrence is
// never counted as an upcoming date. Each occurrence keeps its own event URL;
// the series page links to them and never lists one twice.

export type SeriesOccurrence = {
  id: string;
  slug?: string | null;
  title?: string | null;
  event_date?: string | null;
  status?: string | null;
};

export type SeriesPattern = {
  /** e.g. "Tuesdays at 7:30 PM" */
  label: string;
  /** How many approved occurrences support it. */
  count: number;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * The recurring pattern, or null when it is not supported: fewer than two
 * occurrences, or no weekday/time majority. `timeZone` is the display zone,
 * so a date near midnight is classified in the city's day, not the device's.
 */
export function seriesPattern(
  occurrences: SeriesOccurrence[],
  timeZone = "America/New_York"
): SeriesPattern | null {
  // A cancelled or withdrawn occurrence does not establish the pattern.
  const live = occurrences.filter(
    (event) => event.event_date && (!event.status || event.status === "approved")
  );
  if (live.length < 2) return null;

  const counts = new Map<string, { weekday: number; time: string; count: number }>();
  for (const event of live) {
    const date = new Date(event.event_date as string);
    if (Number.isNaN(date.getTime())) continue;
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(date);
    const weekday = WEEKDAYS.findIndex((day) => day.startsWith(parts.find((part) => part.type === "weekday")?.value ?? ""));
    const hour = parts.find((part) => part.type === "hour")?.value ?? "";
    const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
    const period = parts.find((part) => part.type === "dayPeriod")?.value ?? "";
    if (weekday < 0) continue;
    const time = `${hour}:${minute} ${period}`.trim();
    const key = `${weekday}|${time}`;
    const entry = counts.get(key) ?? { weekday, time, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }

  const best = [...counts.values()].sort((a, b) => b.count - a.count)[0];
  // One agreeing pair is the minimum; a tie between patterns is not a pattern.
  if (!best || best.count < 2) return null;
  const tied = [...counts.values()].filter((entry) => entry.count === best.count).length > 1;
  if (tied) return null;
  return { label: `${WEEKDAYS[best.weekday]}s at ${best.time}`, count: best.count };
}

/** Upcoming approved occurrences, soonest first, one row per event id. */
export function upcomingOccurrences(
  occurrences: SeriesOccurrence[],
  now: Date = new Date()
): SeriesOccurrence[] {
  const seen = new Set<string>();
  return occurrences
    .filter((event) => {
      if (!event.event_date || seen.has(event.id)) return false;
      if (event.status && event.status !== "approved") return false;
      if (new Date(event.event_date).getTime() < now.getTime()) return false;
      seen.add(event.id);
      return true;
    })
    .sort((a, b) => new Date(a.event_date as string).getTime() - new Date(b.event_date as string).getTime());
}
