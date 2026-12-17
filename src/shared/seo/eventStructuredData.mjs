// One DanceEvent graph per approved event page. The client page and the
// build-time prerenderer both call these builders, so the static HTML and the
// loaded page never disagree on an event's structured data. Only facts the
// database holds are emitted: an unknown venue, flyer, link or price is left
// out, never guessed.
import "temporal-polyfill/global";

export const STRUCTURED_DATA_ORIGIN = "https://www.salsasegura.com";

/** Hard cap, mirrored by `public.max_event_flyers()` in the database. */
const FLYER_LIMIT = 5;

const text = (value) => (typeof value === "string" ? value.trim() : "");

/** Only http(s) URLs may become links or image sources. */
function httpUrl(value) {
  try {
    const url = new URL(text(value));
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** The event start as one UTC instant, or "" when the value is unusable. */
export function eventStartInstant(eventDate) {
  const raw = text(eventDate);
  if (!raw) return "";
  try {
    return Temporal.Instant.from(raw).toString();
  } catch {
    return "";
  }
}

/** Trimmed, de-duplicated http(s) flyers in order, capped like the database. */
export function eventFlyerUrls(event) {
  const sources = event?.image_urls?.length ? event.image_urls : [event?.image_url];
  const seen = new Set();
  for (const raw of Array.isArray(sources) ? sources : []) {
    const url = httpUrl(raw);
    if (!url) continue;
    seen.add(url);
    if (seen.size === FLYER_LIMIT) break;
  }
  return [...seen];
}

/** A linked public entity as a schema.org Organization, or null without a name. */
function organization(ref) {
  const name = text(ref?.name);
  if (!name) return null;
  const hint = entityPathHint(ref);
  return { "@type": "Organization", name, ...(hint && { url: `${STRUCTURED_DATA_ORIGIN}${hint}` }) };
}

/** The entity's public path when its kind is routable; empty otherwise. */
function entityPathHint(ref) {
  const prefix = ENTITY_PREFIXES[ref?.kind];
  return prefix && text(ref?.slug) ? `/${prefix}/${ref.slug}` : "";
}

/** Mirrors ENTITY_PATHS in src/features/entities/model: kind to URL prefix. */
const ENTITY_PREFIXES = {
  venue: "v",
  organizer: "o",
  school: "s",
  instructor: "i",
  artist: "a",
  dj: "dj",
  series: "series",
  city: "events",
};

/** A currency code only when the row records one: the platform default is never assumed. */
function currencyCode(value) {
  const code = text(value).toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : "";
}

/**
 * The event's graph, or null when it has no name or no usable start date: an
 * event page without those cannot publish a valid DanceEvent.
 *
 * `path` is the canonical route path; omit it when the event has no routable
 * URL, and the `url` key stays absent.
 *
 * Only recorded facts are emitted. There is no end time, attendance mode or
 * currency column on a public event today, so `endDate`, `OnlineEventAttendanceMode`
 * and `offers` stay absent until a row actually carries them: an offer needs both
 * an amount and a currency, and a price with no currency is not one.
 *
 * A row whose status is surfaced and is not approved has no public page, so it
 * gets no public graph: a pending, rejected, cancelled or archived event must
 * never be machine-readable as a scheduled one.
 */
export function buildEventStructuredData(event, path) {
  if (event?.status != null && event.status !== "approved") return null;
  const name = text(event?.title);
  const startDate = eventStartInstant(event?.event_date);
  if (!name || !startDate) return null;

  const description = text(event?.description);
  const venue = text(event?.location);
  const address = text(event?.address);
  const images = eventFlyerUrls(event);
  const rsvp = httpUrl(event?.rsvp_link);
  const currency = currencyCode(event?.price_currency);
  const knownPrice =
    currency &&
    (event?.price_type === "free" ||
      (event?.price_type === "paid" && typeof event?.price_amount === "number"));
  const url = text(path).startsWith("/") ? `${STRUCTURED_DATA_ORIGIN}${path}` : "";
  const organizer = organization(event?.public_entities?.organizer);

  return {
    "@context": "https://schema.org",
    "@type": "DanceEvent",
    name,
    ...(description && { description }),
    startDate,
    ...(url && { url }),
    ...(images.length && { image: images }),
    eventStatus: "https://schema.org/EventScheduled",
    // Attendance mode and place describe one fact: an in-person event with a
    // known room. Without a room the graph says nothing about either.
    ...(venue && {
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: {
        "@type": "Place",
        name: venue,
        ...(address && { address: { "@type": "PostalAddress", streetAddress: address } }),
      },
    }),
    ...(organizer && { organizer }),
    ...(rsvp &&
      knownPrice && {
        offers: {
          "@type": "Offer",
          url: rsvp,
          price: event.price_type === "free" ? 0 : event.price_amount,
          priceCurrency: currency,
        },
      }),
  };
}

/** The graph as inline `<script>` text, or null when there is nothing valid to emit. */
export function eventStructuredDataScript(event, path) {
  const graph = buildEventStructuredData(event, path);
  if (!graph) return null;
  return JSON.stringify(graph).replace(
    /[<>&\u2028\u2029]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`
  );
}
