// Column event_date is timestamp with time zone (timestamptz)
import "temporal-polyfill/global";
import { getEventTypes, type DatabaseEvent, type EventType, type ScheduleXEvent } from "./types";
import { timeZoneForDisplay } from "../../../shared/utils/timezone";
import { CALENDARS_CONFIG } from "./calendarsConfig";
import { eventFlyerList } from "./eventFlyers";

// The database has not always been constrained to known types (production
// held "club/bar" rows); views colour by type, so unknown ones never leave here.
const isKnownType = (type: string): type is EventType => type in CALENDARS_CONFIG;

const DEFAULT_DURATION_HOURS = 4;

// Convert database event to Schedule-X event
export function databaseEventToScheduleX(
  event: DatabaseEvent,
  options: { timeZone?: string } = {}
): ScheduleXEvent {
  // Wall-clock in the event's own zone (event > series > venue > metro), never a
  // blanket New York: a Los Angeles 8pm social must display as 8pm. Callers that
  // group events into a fixed zone (itinerary nights) pass that zone instead.
  const timeZone =
    options.timeZone ??
    timeZoneForDisplay({
      event: event.time_zone,
      series: event.series_time_zone,
      venue: event.venue_time_zone,
      metro: event.city,
    });
  const zdt = Temporal.Instant.from(event.event_date).toZonedDateTimeISO(timeZone);

  const start = formatDateTime(zdt);

  // Add duration
  const endZdt = zdt.add({ hours: DEFAULT_DURATION_HOURS });
  const end = formatDateTime(endZdt);

  return {
    id: event.id,
    slug: event.slug ?? undefined,
    publicEntities: event.public_entities ?? undefined,
    title: event.title,
    start,
    end,
    calendarId: isKnownType(event.event_type) ? event.event_type : "social",
    eventTypes: getEventTypes(event).filter(isKnownType),
    location: event.location ?? undefined,
    description: event.description ?? undefined,
    address: event.address ?? undefined,
    rsvpLink: event.rsvp_link ?? undefined,
    city: event.city,
    sublocation: event.sublocation ?? undefined,
    neighborhood: event.neighborhood ?? undefined,
    host: event.host ?? undefined,
    recurrence: event.recurrence ?? undefined,
    timeZone,
    gallery: event.gallery ?? undefined,
    contactEmail: event.contact_email ?? undefined,
    contactInstagram: event.contact_instagram ?? undefined,
    contactWebsite: event.contact_website ?? undefined,
   danceStyles:
      event.taxonomy_terms.length > 0
        ? event.taxonomy_terms
            .filter((term) => term.category === "dance_style")
            .map((term) => term.name)
        : (event.dance_styles ?? []),
    eventAttributes:
      event.taxonomy_terms.length > 0
        ? event.taxonomy_terms
            .filter((term) => term.category === "event_attribute")
            .map((term) => term.name)
        : undefined,
    imageUrl: event.image_url ?? undefined,
    imageUrls: eventFlyerList(event),
    posterImageUrl: event.poster_image_url ?? undefined,
    priceType: event.price_type ?? undefined,
    practicalFacts: {
      dress: event.dress_code ?? undefined,
      arrival: event.arrival_note ?? undefined,
      accessibility: event.accessibility_note ?? undefined,
      age: event.age_limit ?? undefined,
    },
    priceAmount: event.price_amount ?? undefined,
    createdAt: event.created_at,
    sourceType: event.source_type,
    artistId: event.artist_id ?? undefined,
    rsvpEnabled: event.rsvp_enabled,
    rsvpClosed: event.rsvp_closed,
    rsvpLimit: event.rsvp_limit,
    featured: event.featured_at ? true : undefined,
  };
}

// Format a ZonedDateTime object to "YYYY-MM-DD HH:mm" (the format Schedule-X expects)
function formatDateTime(zdt: Temporal.ZonedDateTime): string {
  const year = zdt.year.toString().padStart(4, "0");
  const month = zdt.month.toString().padStart(2, "0");
  const day = zdt.day.toString().padStart(2, "0");
  const hours = zdt.hour.toString().padStart(2, "0");
  const minutes = zdt.minute.toString().padStart(2, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}
