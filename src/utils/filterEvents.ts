// Purpose: Filter Schedule-X events by event type for the calendar toolbar.

import { EventType, ScheduleXEvent } from "../types/events";
import { scheduleXEventTypes } from "../features/events/model/eventTypeDisplay";

export type TypeFilter = "all" | "live-music" | EventType;

export type PriceFilter = "all" | "free";

/**
 * Only events explicitly marked free. A missing price, an unknown price, or an
 * external RSVP link never matches, so "Free" is a promise the data keeps.
 */
export function filterEventsByPrice(events: ScheduleXEvent[], filter: PriceFilter): ScheduleXEvent[] {
  return filter === "all" ? events : events.filter((event) => event.priceType === "free");
}

/** Matches ANY of an event's categories, not only the primary calendar color. */
export function filterEventsByType(events: ScheduleXEvent[], filter: TypeFilter): ScheduleXEvent[] {
  if (filter === "all") return events;
  return events.filter((event) => {
    const types = scheduleXEventTypes(event);
    return filter === "live-music"
      ? types.includes("live_music") || types.includes("concert")
      : types.includes(filter);
  });
}
