import { Link } from "react-router-dom";
import {
  eventSummaryTimeZone,
  eventNightLabel,
  eventDateParts,
  formatEventDate,
  isImminentNight,
} from "../model/format";
import { entityHref } from "../model";
import type { EventSummary } from "../model";

export interface PublicEntityEventsSectionProps {
  title: string;
  events: EventSummary[];
  showWhen: boolean;
}

export function PublicEntityEventsSection({
  title,
  events,
  showWhen,
}: PublicEntityEventsSectionProps) {
  return (
    <section
      className="public-entity-page__events"
      aria-labelledby={`entity-events-${title.toLowerCase()}`}
    >
      <h2 id={`entity-events-${title.toLowerCase()}`}>{title}</h2>
      {events.length === 0 ? (
        <p className="public-entity-page__empty">No {title.toLowerCase()} events listed.</p>
      ) : (
        <ul>
          {events.map((event) => {
            const zone = eventSummaryTimeZone(event);
            const night = showWhen ? eventNightLabel(event) : null;
            // The label already says which day it is, so an upcoming row only needs the time.
            const when = night
              ? (eventDateParts(event.event_date, zone)?.time ?? "")
              : formatEventDate(event.event_date, zone);
            return (
              <li key={event.id}>
                <Link
                  className="public-entity-page__event"
                  to={entityHref({ kind: "event", slug: event.slug })}
                >
                  {event.image_url && (
                    <img src={event.image_url} alt="" loading="lazy" decoding="async" />
                  )}
                  <span className="public-entity-page__event-copy">
                    <strong>{event.title}</strong>
                    <span className="public-entity-page__event-when">
                      {night && (
                        <span
                          className={`public-entity-page__event-night${
                            isImminentNight(night) ? " public-entity-page__event-night--soon" : ""
                          }`}
                        >
                          {night} ·{" "}
                        </span>
                      )}
                      {when}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
