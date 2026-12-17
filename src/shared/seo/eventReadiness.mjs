// One publishing-readiness rule set for a public event page, over the same
// facts the page, its metadata and its structured data already use. The
// moderator review, the organiser-facing checklist and the tests all read this
// module, so a rule cannot say one thing in one place and another elsewhere.
//
// Two kinds of finding:
// - blocking: the listing cannot be published honestly (no name, no usable
//   date, no city, no place, no route). The server approval path enforces the
//   subset a SQL function can evaluate (see the approval migration).
// - advisory: the listing can publish, but it would be better with the fix.
//   An unknown optional fact is never turned into a requirement.
//
// The database stores the start as `timestamptz`, so the instant itself is
// never ambiguous; only the display zone can be unresolved, and the page has an
// existing documented fallback for that.
import "temporal-polyfill/global";
import { eventPublicPath } from "./publicPaths.mjs";
import { eventFlyerUrls, eventStartInstant } from "./eventStructuredData.mjs";
import metroTimeZones from "../../../api/src/lib/metroTimeZones.json" with { type: "json" };

/** The event's type list: the multi-type selection wins, then the single type. */
export function eventTypeList(event) {
  const types = Array.isArray(event?.event_types) && event.event_types.length
    ? [...new Set(event.event_types)]
    : event?.event_type
      ? [event.event_type]
      : [];
  return types.filter((type) => typeof type === "string" && type);
}

/** True only for a zone Intl accepts as an IANA identifier (never a bare offset). */
function isIanaZone(value) {
  if (typeof value !== "string" || !value.trim() || /^[+-]\d/.test(value.trim())) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value.trim() });
    return true;
  } catch {
    return false;
  }
}

/** The metro's canonical zone, or null for a metro the shared map does not know. */
export function metroZone(city) {
  const slug = typeof city === "string" ? city.trim().toLowerCase() : "";
  return slug && Object.hasOwn(metroTimeZones, slug) ? metroTimeZones[slug] : null;
}

/**
 * Which zone the page shows, and where it came from: the event's own explicit
 * zone, then its series, then its venue, then the metro map. A present but
 * invalid explicit zone is reported as such instead of being skipped silently.
 */
export function resolveEventZone(event) {
  for (const [source, value] of [
    ["event", event?.time_zone],
    ["series", event?.series_time_zone],
    ["venue", event?.venue_time_zone],
  ]) {
    if (value == null || String(value).trim() === "") continue;
    return isIanaZone(value)
      ? { value: String(value).trim(), source }
      : { value: null, source: null, invalid: { value: String(value).trim(), source } };
  }
  const metro = metroZone(event?.city);
  return metro ? { value: metro, source: "metro" } : { value: null, source: null };
}

/** The event's dance-style names, from the public taxonomy terms or the legacy list. */
export function eventStyles(event) {
  const terms = Array.isArray(event?.taxonomy_terms)
    ? event.taxonomy_terms
        .filter((term) => term?.category === "dance_style")
        .map((term) => (typeof term?.name === "string" ? term.name.trim() : ""))
    : [];
  const legacy = Array.isArray(event?.dance_styles) ? event.dance_styles : [];
  return [...new Set([...terms, ...legacy].filter((name) => typeof name === "string" && name))];
}

/** A price amount from a number or a numeric string; anything else is unknown. */
function priceAmount(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * The canonical public facts of one event, as every rule reads them. Only what
 * a public reader can see is here: no submitter, contact or moderation field.
 */
export function eventPublicFacts(event) {
  const zone = resolveEventZone(event);
  const flyerSources = Array.isArray(event?.image_urls) && event.image_urls.length
    ? event.image_urls
    : [event?.image_url];
  const flyers = eventFlyerUrls(event);
  return {
    id: typeof event?.id === "string" ? event.id : "",
    slug: typeof event?.slug === "string" ? event.slug : "",
    path: eventPublicPath(event),
    title: typeof event?.title === "string" ? event.title.trim() : "",
    description: typeof event?.description === "string" ? event.description.trim() : "",
    startInstant: eventStartInstant(event?.event_date),
    timeZone: zone.value,
    timeZoneSource: zone.source,
    invalidTimeZone: zone.invalid ?? null,
    city: typeof event?.city === "string" ? event.city.trim() : "",
    venueName: typeof event?.location === "string" ? event.location.trim() : "",
    address: typeof event?.address === "string" ? event.address.trim() : "",
    organizerName: typeof event?.host === "string" ? event.host.trim() : "",
    organizerLinked: Boolean(
      event?.public_entities?.organizer?.slug || event?.public_entities?.organizer?.id
    ),
    venueLinked: Boolean(event?.public_entities?.venue?.slug || event?.public_entities?.venue?.id),
    eventTypes: eventTypeList(event),
    flyers,
    // A supplied flyer value that is not a usable http(s) URL is a defect of its own.
    invalidFlyerCount: flyerSources.filter((value) => typeof value === "string" && value.trim()).length -
      flyers.length,
    priceType: event?.price_type === "free" || event?.price_type === "paid" ? event.price_type : null,
    priceAmount: priceAmount(event?.price_amount),
    rsvpLink: typeof event?.rsvp_link === "string" && event.rsvp_link.trim() ? event.rsvp_link.trim() : "",
  };
}

/** True for an http(s) URL; the only links a public page may offer. */
export function isHttpUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const TITLE_MIN = 3;
const GENERIC_TITLE = /^(untitled|test|event|tbd|asdf)\b/i;
const DESCRIPTION_MIN = 70;

/** Every stable finding code, with the severity and the field it points at. */
export const EVENT_READINESS_RULES = {
  title_missing: { severity: "blocking", field: "title" },
  event_type_missing: { severity: "blocking", field: "event_type" },
  date_invalid: { severity: "blocking", field: "event_date" },
  city_missing: { severity: "blocking", field: "city" },
  place_missing: { severity: "blocking", field: "location" },
  canonical_path_missing: { severity: "blocking", field: "slug" },
  time_zone_invalid: { severity: "blocking", field: "event_date" },
  title_weak: { severity: "advisory", field: "title" },
  description_missing: { severity: "advisory", field: "description" },
  description_weak: { severity: "advisory", field: "description" },
  time_zone_unresolved: { severity: "advisory", field: "event_date" },
  end_time_unknown: { severity: "advisory", field: "event_date" },
  price_missing: { severity: "advisory", field: "price_type" },
  price_amount_missing: { severity: "advisory", field: "price_amount" },
  image_missing: { severity: "advisory", field: "image_url" },
  image_invalid: { severity: "advisory", field: "image_url" },
  organizer_missing: { severity: "advisory", field: "host" },
  venue_link_missing: { severity: "advisory", field: "location" },
  rsvp_link_invalid: { severity: "advisory", field: "rsvp_link" },
  dance_styles_missing: { severity: "advisory", field: "dance_styles" },
};

const MESSAGE = {
  title_missing: ["The event has no title.", "Add the name of the night."],
  event_type_missing: ["The event has no type.", "Choose at least one event type."],
  date_invalid: ["The start date is missing or unreadable.", "Choose the date and time the event starts."],
  city_missing: ["The event has no city.", "Choose the city the event happens in."],
  place_missing: ["The event names no venue or address.", "Name the venue, or give the address."],
  canonical_path_missing: ["The event has no public URL.", "The event record needs its id before it can be linked."],
  time_zone_invalid: ["A stored time zone is not a real IANA zone.", "Replace it with a zone such as America/New_York."],
  title_weak: ["The title is very short or a placeholder.", "Use the night's real name."],
  description_missing: ["There is no description.", "Describe the night; the page still derives a summary from the other facts."],
  description_weak: ["The description is too short to say what the night is.", "Add a sentence or two about the music, the floor and who comes."],
  time_zone_unresolved: ["The display time zone is unknown; the page falls back to the platform default.", "Link a venue with a time zone, or use a city with a known zone."],
  end_time_unknown: ["No end time is recorded; the page shows the platform's four-hour default.", "Record an end time when the event has one."],
  price_missing: ["The event does not say whether it is free or paid.", "Choose free or paid."],
  price_amount_missing: ["The event is paid but has no amount.", "Enter the price, or mark it free."],
  image_missing: ["There is no flyer.", "Add a flyer so the listing stands out."],
  image_invalid: ["A flyer value is not a usable http(s) URL.", "Upload the flyer again or paste a direct image URL."],
  organizer_missing: ["No host or organizer is named.", "Name the host."],
  venue_link_missing: ["The venue is typed text, not a linked venue page.", "Link the venue record so its page can be found."],
  rsvp_link_invalid: ["The RSVP link is not an http(s) URL.", "Fix the link or remove it."],
  dance_styles_missing: ["No dance styles are tagged.", "Tag the styles so the event appears in style filters."],
};

/**
 * All findings for one event, blocking first, each with a stable code, its
 * severity, the field to fix, a plain explanation and a suggested correction.
 *
 * `requireCanonicalPath` is false for a record that has no public URL yet (a
 * pending submission): the route rule then has nothing to judge.
 */
export function evaluateEventReadiness(event, { requireCanonicalPath = true } = {}) {
  const facts = eventPublicFacts(event);
  const findings = [];
  const add = (code) => {
    const rule = EVENT_READINESS_RULES[code];
    const [message, correction] = MESSAGE[code];
    findings.push({ code, severity: rule.severity, field: rule.field, message, correction });
  };

  if (!facts.title) add("title_missing");
  else if (facts.title.length < TITLE_MIN || GENERIC_TITLE.test(facts.title)) add("title_weak");
  if (facts.eventTypes.length === 0) add("event_type_missing");
  if (!facts.startInstant) add("date_invalid");
  if (!facts.city) add("city_missing");
  if (!facts.venueName && !facts.address) add("place_missing");
  if (requireCanonicalPath && !facts.path) add("canonical_path_missing");
  if (facts.invalidTimeZone) add("time_zone_invalid");
  else if (!facts.timeZone) add("time_zone_unresolved");

  if (!facts.description) add("description_missing");
  else if (facts.description.length < DESCRIPTION_MIN) add("description_weak");
  // No event column stores an end time, so this is always advisory, never a lie about one.
  add("end_time_unknown");
  if (!facts.priceType) add("price_missing");
  if (facts.priceType === "paid" && facts.priceAmount == null) add("price_amount_missing");
  if (!facts.flyers.length && !facts.invalidFlyerCount) add("image_missing");
  if (facts.invalidFlyerCount > 0) add("image_invalid");
  if (!facts.organizerName && !facts.organizerLinked) add("organizer_missing");
  if (facts.venueName && !facts.venueLinked) add("venue_link_missing");
  if (facts.rsvpLink && !isHttpUrl(facts.rsvpLink)) add("rsvp_link_invalid");
  if (!eventStyles(event).length) add("dance_styles_missing");

  const blocking = findings.filter((finding) => finding.severity === "blocking");
  const advisory = findings.filter((finding) => finding.severity === "advisory");
  return { ready: blocking.length === 0, blocking, advisory, findings, facts };
}
