import { eventDateParts, eventNightLabel, eventSummaryTimeZone } from "../../model/format";
import { entityHref, type EventSummary } from "../../model";
import type { RowItem } from "@/components/profile/RowList";
import type { UpcomingItem } from "@/components/profile/UpcomingCard";

/** One night as a dated row: the right-hand note carries its month and day. */
export function eventRowItem(event: EventSummary): RowItem {
  const parts = eventDateParts(event.event_date, eventSummaryTimeZone(event));
  return {
    id: event.id,
    href: entityHref({ kind: "event", slug: event.slug }),
    title: event.title,
    meta: [parts?.weekday, parts?.time, event.location].filter(Boolean).join(" · "),
    when: parts ? `${parts.month} ${parts.day}` : "",
    dot: "muted",
  };
}

/** The same night on a date-badge card, where the badge carries month and day. */
export function upcomingRowItem(event: EventSummary): UpcomingItem {
  const parts = eventDateParts(event.event_date, eventSummaryTimeZone(event));
  return {
    id: event.id,
    href: entityHref({ kind: "event", slug: event.slug }),
    top: parts?.month ?? "",
    day: parts?.day ?? "",
    title: event.title,
    meta: [eventNightLabel(event) ?? parts?.weekday, parts?.time, event.location].filter(Boolean).join(" · "),
  };
}
