import "temporal-polyfill/global";
import type { DatabaseEvent } from "../../events/model/types";

export function formatEventDay(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return String(zdt.day);
}

export function formatEventMonth(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { month: "short" }).toUpperCase();
}

export function formatEventWeekday(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { weekday: "short" }).toUpperCase();
}

export function formatEventDate(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { month: "short", day: "numeric" });
}

export function formatEventTime(event: DatabaseEvent): string {
  if (event.event_time) return event.event_time;
  const zdt = Temporal.Instant.from(event.event_date).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" });
}
