import "temporal-polyfill/global";
import { EVENT_TYPE_LABELS, isEventType } from "../../../events/model/types";
import { subLocationLabel } from "../../../metros/model/sublocation";
import { timeZoneForDisplay } from "../../../../shared/utils/timezone";
import type { DjPerformance } from "..";

/** The calendar shows a weekly event's first date plus 12 weekly repeats (Calendar.tsx). */
export const WEEKLY_REPEATS = 12;

export type PerformanceWhen = {
  /** The occurrence this row is about: the next one ahead, or the last one for history. */
  at: Temporal.ZonedDateTime;
  weekly: boolean;
  zone: string;
};

/** Same event > venue > metro rule as every other listing row; never the viewer's zone. */
export function performanceZone(performance: Pick<DjPerformance, "venue_time_zone" | "city">): string {
  return timeZoneForDisplay({ venue: performance.venue_time_zone, metro: performance.city });
}

/**
 * Weekly events repeat in local wall time, so a 9 PM social stays 9 PM across DST.
 * Upcoming rows show the next occurrence still ahead; past rows show the last one.
 * A weekly row whose window closed while the page was open resolves to null.
 */
export function performanceWhen(
  performance: Pick<DjPerformance, "event_date" | "recurrence" | "venue_time_zone" | "city">,
  scope: "upcoming" | "past",
  now: Temporal.Instant = Temporal.Now.instant(),
): PerformanceWhen | null {
  const zone = performanceZone(performance);
  let first: Temporal.ZonedDateTime;
  try {
    first = Temporal.Instant.from(performance.event_date).toZonedDateTimeISO(zone);
  } catch {
    return null;
  }
  if (performance.recurrence !== "weekly") return { at: first, weekly: false, zone };
  if (scope === "past") return { at: first.add({ weeks: WEEKLY_REPEATS }), weekly: true, zone };
  for (let week = 0; week <= WEEKLY_REPEATS; week += 1) {
    const at = first.add({ weeks: week });
    if (Temporal.Instant.compare(at.toInstant(), now) >= 0) return { at, weekly: true, zone };
  }
  return null;
}

export function performanceTypes(performance: Pick<DjPerformance, "event_types">): string[] {
  return performance.event_types.map((type) => (isEventType(type) ? EVENT_TYPE_LABELS[type] : type));
}

/** "Gold Room · The Bronx, New York City", from the canonical venue and event geography. */
export function performancePlace(performance: Pick<DjPerformance, "venue" | "location" | "sublocation" | "city_name" | "city">): string {
  const area = [subLocationLabel(performance.sublocation), performance.city_name ?? performance.city.replace(/-/g, " ")].filter(Boolean).join(", ");
  const venue = performance.venue?.name ?? performance.location;
  return [venue, area].filter(Boolean).join(" · ");
}

export function formatPerformanceWhen(when: PerformanceWhen, scope: "upcoming" | "past"): { day: string; month: string; line: string } {
  const at = when.at;
  const time = at.toLocaleString("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  const weekday = at.toLocaleString("en-US", { weekday: "long" });
  const date = at.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return {
    day: String(at.day),
    month: at.toLocaleString("en-US", { month: "short" }),
    line: !when.weekly ? `${date}, ${time}` : scope === "upcoming" ? `Every ${weekday} · next ${date}, ${time}` : `Weekly on ${weekday}s · last ${date}, ${time}`,
  };
}
