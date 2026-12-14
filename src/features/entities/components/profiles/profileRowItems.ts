import { eventDateParts, eventNightLabel, eventSummaryTimeZone } from "../../model/format";
import { ENTITY_LABELS, entityHref, type EventSummary, type PublicEntityRef } from "../../model";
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

/** A linked place or person as a desk row: its kind is the meta line, no date note. */
export function refRowItem(ref: PublicEntityRef, dot: RowItem["dot"] = "muted"): RowItem {
  return {
    id: `${ref.kind}:${ref.id}`,
    href: entityHref(ref),
    title: ref.name,
    meta: ENTITY_LABELS[ref.kind],
    when: "",
    dot,
  };
}
