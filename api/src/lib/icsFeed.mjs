// RFC 5545 writer for the public per-metro calendar feed. Pure and dependency
// free (Intl only) so the deployed function bundle stays as small as the API
// package: `ical.js` exists in this repo but only for import-side tests.
//
// Only fields the handler allowlists reach this module. Times are rendered in
// the metro's display zone (the same rung-4 fallback the site uses) with a
// VTIMEZONE block, never as floating or blanket-New-York wall times.
import metroTimeZones from "./metroTimeZones.json" with { type: "json" };

/** Mirrors PLATFORM_DEFAULT_TIME_ZONE in src/shared/utils/timezone.ts. */
export const DEFAULT_TIME_ZONE = "America/New_York";
/** Mirrors DEFAULT_DURATION_HOURS in src/features/events/model/convert.ts. */
export const EVENT_DURATION_HOURS = 4;
/** PostgREST's default page ceiling; one request, no pagination surprise. */
export const MAX_FEED_EVENTS = 1000;

const RFC_LINE_END = "\r\n";
const MAX_LINE_OCTETS = 75;

/**
 * Metro slug -> display zone. Slugs outside the map (a metro added later) fall
 * back to the platform zone, exactly like timeZoneForDisplay() does for rows
 * nothing resolves for.
 */
export function metroTimeZone(slug) {
  return metroTimeZones[slug] ?? DEFAULT_TIME_ZONE;
}

/**
 * VTIMEZONE for every zone metroTimeZones.json can produce. The rules are the
 * post-2007 US schedule and the EU schedule; both are stable, and the feed test
 * fails if the map grows a zone without its block here.
 */
const VTIMEZONE_BLOCKS = {
  "America/New_York": {
    standard: { from: "-0400", to: "-0500", name: "EST", dtStart: "19701101T020000", rule: "FREQ=YEARLY;BYMONTH=11;BYDAY=1SU" },
    daylight: { from: "-0500", to: "-0400", name: "EDT", dtStart: "19700308T020000", rule: "FREQ=YEARLY;BYMONTH=3;BYDAY=2SU" },
  },
  "America/Chicago": {
    standard: { from: "-0500", to: "-0600", name: "CST", dtStart: "19701101T020000", rule: "FREQ=YEARLY;BYMONTH=11;BYDAY=1SU" },
    daylight: { from: "-0600", to: "-0500", name: "CDT", dtStart: "19700308T020000", rule: "FREQ=YEARLY;BYMONTH=3;BYDAY=2SU" },
  },
  "America/Los_Angeles": {
    standard: { from: "-0700", to: "-0800", name: "PST", dtStart: "19701101T020000", rule: "FREQ=YEARLY;BYMONTH=11;BYDAY=1SU" },
    daylight: { from: "-0800", to: "-0700", name: "PDT", dtStart: "19700308T020000", rule: "FREQ=YEARLY;BYMONTH=3;BYDAY=2SU" },
  },
  "Europe/London": {
    standard: { from: "+0100", to: "+0000", name: "GMT", dtStart: "19701025T020000", rule: "FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU" },
    daylight: { from: "+0000", to: "+0100", name: "BST", dtStart: "19700329T010000", rule: "FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU" },
  },
};

export function hasVTimeZoneBlock(zone) {
  return Object.hasOwn(VTIMEZONE_BLOCKS, zone);
}

/** TEXT value escaping: backslash, semicolon, comma and line breaks (RFC 5545 §3.3.11). */
export function escapeIcsText(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\n|\r/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

const byteLength = (value) => new TextEncoder().encode(value).length;

/**
 * Split one logical line into ≤75-octet physical lines; continuations start
 * with a single space. Iterates code points so a multibyte character is never
 * cut in half.
 */
export function foldLine(line) {
  if (byteLength(line) <= MAX_LINE_OCTETS) return [line];
  const lines = [];
  let current = "";
  for (const character of line) {
    if (byteLength(current) + byteLength(character) > MAX_LINE_OCTETS) {
      lines.push(current);
      current = " ";
    }
    current += character;
  }
  lines.push(current);
  return lines;
}

const zonedDateTimeStamp = (instant, zone) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(instant).map((part) => [part.type, part.value])
  );
  return `${parts.year}${parts.month}${parts.day}T${parts.hour}${parts.minute}${parts.second}`;
};

const utcStamp = (instant) => instant.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

const vtimeZoneLines = (zone) => {
  const block = VTIMEZONE_BLOCKS[zone];
  const sub = (kind) => {
    const spec = block[kind];
    return [
      `BEGIN:${kind === "standard" ? "STANDARD" : "DAYLIGHT"}`,
      `TZOFFSETFROM:${spec.from}`,
      `TZOFFSETTO:${spec.to}`,
      `TZNAME:${spec.name}`,
      `DTSTART:${spec.dtStart}`,
      `RRULE:${spec.rule}`,
      `END:${kind === "standard" ? "STANDARD" : "DAYLIGHT"}`,
    ];
  };
  return [`BEGIN:VTIMEZONE`, `TZID:${zone}`, ...sub("daylight"), ...sub("standard"), `END:VTIMEZONE`];
};

const eventLines = (event, { zone, origin, dtstamp }) => {
  const start = new Date(event.event_date);
  const end = new Date(start.getTime() + EVENT_DURATION_HOURS * 3600_000);
  const startStamp = zonedDateTimeStamp(start, zone);
  const endStamp = zonedDateTimeStamp(end, zone);
  const pagePath = typeof event.slug === "string" && event.slug ? event.slug : event.id;
  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.id}@salsasegura.com`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;TZID=${zone}:${startStamp}`,
    `DTEND;TZID=${zone}:${endStamp}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `URL:${origin}/events/${pagePath}`,
  ];
  if (typeof event.description === "string" && event.description.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  }
  if (event.location || event.address) {
    lines.push(`LOCATION:${escapeIcsText([event.location, event.address].filter(Boolean).join(", "))}`);
  }
  if (typeof event.event_type === "string" && event.event_type) {
    lines.push(`CATEGORIES:${escapeIcsText(event.event_type)}`);
  }
  const updated = Date.parse(event.updated_at ?? "");
  if (Number.isFinite(updated)) lines.push(`LAST-MODIFIED:${utcStamp(new Date(updated))}`);
  lines.push("END:VEVENT");
  return lines;
};

/**
 * Build the whole feed. `events` must already be approved, upcoming and ordered;
 * this function filters nothing — the handler's query owns that contract.
 */
export function buildIcsFeed({ metro, events, origin, now = new Date() }) {
  const zone = metroTimeZone(metro.slug);
  if (!hasVTimeZoneBlock(zone)) throw new Error(`No VTIMEZONE block for ${zone}`);
  const dtstamp = utcStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//Salsa Segura//Community Calendar//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`${metro.name} salsa and bachata events`)}`,
    `X-WR-TIMEZONE:${zone}`,
    ...vtimeZoneLines(zone),
  ];
  for (const event of events) lines.push(...eventLines(event, { zone, origin, dtstamp }));
  lines.push("END:VCALENDAR");
  return `${lines.flatMap(foldLine).join(RFC_LINE_END)}${RFC_LINE_END}`;
}
