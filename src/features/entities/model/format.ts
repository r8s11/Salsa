import "temporal-polyfill/global";
import {
  PLATFORM_DEFAULT_TIME_ZONE,
  isValidIanaTimeZone,
  timeZoneForDisplay,
} from "../../../shared/utils/timezone";
import type { EventSummary, PublicEntityRef } from "./";

/**
 * The zone a listing row's instant is displayed in: the same event > series >
 * venue > metro rule the event composer and calendar use (shared/utils/timezone).
 * The public payload carries the venue zone and the metro slug (`city`); events
 * and series have no stored zone. Never the viewer's zone.
 */
export function eventSummaryTimeZone(event: Pick<EventSummary, "city" | "venue_time_zone">): string {
  return timeZoneForDisplay({ venue: event.venue_time_zone, metro: event.city });
}

/** A missing or invalid zone falls back to the platform default instead of throwing. */
function displayZone(timeZone: string | null | undefined): string {
  return isValidIanaTimeZone(timeZone) ? timeZone.trim() : PLATFORM_DEFAULT_TIME_ZONE;
}

export function formatEventDate(value: string, timeZone: string | null | undefined): string {
  try {
    return Temporal.Instant.from(value)
      .toZonedDateTimeISO(displayZone(timeZone))
      .toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return value;
  }
}

/**
 * `city` is a metro slug on most listings: show the metro's name when it is one,
 * and any other city text as written (only hyphens become spaces).
 */
export function entityLocation(
  entity: Pick<PublicEntityRef, "address" | "city" | "state_region" | "country">,
  metros: readonly { slug: string; name: string }[] = []
): string {
  const city = entity.city ? (metros.find((metro) => metro.slug === entity.city)?.name ?? entity.city.replace(/-/g, " ")) : null;
  return [entity.address, city, entity.state_region, entity.country].filter(Boolean).join(", ");
}

// A start at or after 5pm is a night out; earlier the same day is "today".
const EVENING_STARTS_AT_HOUR = 17;

/**
 * How soon a listing happens, in the event's own zone: "Tonight", "Today",
 * "Tomorrow", the weekday inside the coming week, otherwise "Thu, Oct 22".
 * Counted from today's date in that same zone, never the viewer's.
 */
export function eventNightLabel(
  event: Pick<EventSummary, "event_date" | "city" | "venue_time_zone">
): string | null {
  try {
    const zone = displayZone(eventSummaryTimeZone(event));
    const zoned = Temporal.Instant.from(event.event_date).toZonedDateTimeISO(zone);
    const daysAway = Temporal.Now.plainDateISO(zone).until(zoned.toPlainDate(), { largestUnit: "days" }).days;
    if (daysAway === 0) return zoned.hour >= EVENING_STARTS_AT_HOUR ? "Tonight" : "Today";
    if (daysAway === 1) return "Tomorrow";
    if (daysAway > 1 && daysAway < 7) return zoned.toLocaleString(undefined, { weekday: "long" });
    return zoned.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric" });
  } catch {
    return null;
  }
}

/** Bonds the label to the dancer's own evening: the next night is worth noticing. */
export function isImminentNight(label: string | null): boolean {
  return label === "Tonight" || label === "Tomorrow" || label === "Today";
}

export function eventDateParts(
  value: string,
  timeZone: string | null | undefined
): { day: string; month: string; weekday: string; time: string } | null {
  try {
    const zoned = Temporal.Instant.from(value).toZonedDateTimeISO(displayZone(timeZone));
    return {
      day: String(zoned.day),
      month: zoned.toLocaleString(undefined, { month: "short" }),
      weekday: zoned.toLocaleString(undefined, { weekday: "short" }),
      time: zoned.toLocaleString(undefined, { timeStyle: "short" }),
    };
  } catch {
    return null;
  }
}
