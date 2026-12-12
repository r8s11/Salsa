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

/**
 * The event's graph, or null when it has no name or no usable start date: an
 * event page without those cannot publish a valid DanceEvent.
 *
 * `path` is the canonical route path; omit it when the event has no routable
 * URL, and the `url` key stays absent.
 */
export function buildEventStructuredData(event, path) {
  const name = text(event?.title);
  const startDate = eventStartInstant(event?.event_date);
  if (!name || !startDate) return null;

  const description = text(event?.description);
  const venue = text(event?.location);
  const address = text(event?.address);
  const images = eventFlyerUrls(event);
  const rsvp = httpUrl(event?.rsvp_link);
  const knownPrice =
    event?.price_type === "free" ||
    (event?.price_type === "paid" && typeof event?.price_amount === "number");
  const url = text(path).startsWith("/") ? `${STRUCTURED_DATA_ORIGIN}${path}` : "";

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
    ...(rsvp &&
      knownPrice && {
        offers: {
          "@type": "Offer",
          url: rsvp,
          price: event.price_type === "free" ? 0 : event.price_amount,
          priceCurrency: "USD",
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
