// Purpose: Generate RFC 5545 .ics files for events, client-side, plus
// deep links to open Maps and Calendar applications from event details.

import "temporal-polyfill/global";
import { ScheduleXEvent } from "../types/events";

import { timeZoneForDisplay } from "../shared/utils/timezone";

// "YYYY-MM-DD HH:mm" -> "YYYYMMDDTHHmm00"
function formatIcsDateTime(scheduleXDateTime: string): string {
  return scheduleXDateTime.replace(/[-:]/g, "").replace(" ", "T") + "00";
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function generateIcs(event: ScheduleXEvent): string {
  const dtstamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const location = [event.location, event.address].filter(Boolean).join(", ");
  const tzid = timeZoneForDisplay({ event: event.timeZone, metro: event.city });

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Salsa Segura//Events//EN",
    "BEGIN:VEVENT",
    `UID:${event.id}@salsasegura.com`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;TZID=${tzid}:${formatIcsDateTime(event.start)}`,
    `DTEND;TZID=${tzid}:${formatIcsDateTime(event.end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    ...(event.description ? [`DESCRIPTION:${escapeIcsText(event.description)}`] : []),
    ...(location ? [`LOCATION:${escapeIcsText(location)}`] : []),
    ...(event.rsvpLink ? [`URL:${event.rsvpLink}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}

export function downloadIcs(event: ScheduleXEvent): void {
  const blob = new Blob([generateIcs(event)], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slugify(event.title) || "event"}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

// ── Maps ─────────────────────────────────────────────────────────────

// Builds a Google Maps URL from a place query. The single builder for every
// Maps link in the app; on mobile the browser prompts to open the native app.
export function mapsHref(query: string | null | undefined): string | null {
  const place = query?.trim();
  if (!place) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

// Builds a Google Maps URL from the event's venue + address.
export function mapsUrl(event: ScheduleXEvent): string | null {
  return mapsHref([event.location, event.address].filter(Boolean).join(", "));
}

// ── Google Calendar deep link ──────────────────────────────────────────

// "YYYY-MM-DD HH:mm" (wall-clock in `timeZone`) -> UTC "YYYYMMDDTHHMMSSZ"
// for the Google Calendar URL `dates` parameter.
function toUtcIso(scheduleXDateTime: string, timeZone: string): string {
  const zdt = Temporal.PlainDateTime.from(scheduleXDateTime.replace(" ", "T")).toZonedDateTime(
    timeZone
  );
  const utc = zdt.withTimeZone("UTC");
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${utc.year}${pad(utc.month)}${pad(utc.day)}T${pad(utc.hour)}${pad(utc.minute)}00Z`;
}

// Builds a Google Calendar "create event" URL. Opening this link
// pre-fills the event details and, on mobile, prompts to open the
// native Calendar app.
export function googleCalendarUrl(event: ScheduleXEvent): string | null {
  if (!event.start || !event.end) return null;

  const text = encodeURIComponent(event.title);
  const zone = timeZoneForDisplay({ event: event.timeZone, metro: event.city });
  const dates = `${toUtcIso(event.start, zone)}/${toUtcIso(event.end, zone)}`;
  const details: string[] = [];
  if (event.description) details.push(event.description);
  if (event.rsvpLink) details.push(`RSVP: ${event.rsvpLink}`);

  const location = [event.location, event.address].filter(Boolean).join(", ");

  const params: string[] = [`text=${text}`, `dates=${dates}`];
  if (details.length > 0) params.push(`details=${encodeURIComponent(details.join("\n\n"))}`);
  if (location) params.push(`location=${encodeURIComponent(location)}`);

  return `https://calendar.google.com/calendar/u/0/r/eventedit?${params.join("&")}`;
}
