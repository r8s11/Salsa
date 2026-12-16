import { Link } from "react-router-dom";
import EventDescription from "./EventDescription";
import { entityHref } from "../../entities/model";
import { EventProvenance } from "./EventProvenance";
import type { DatabaseEvent, EventTaxonomyTerm } from "../model/types";

export interface EventAboutPanelProps {
  aboutPanelId: string;
  aboutTabId: string;
  tab: "about" | "album";
  event: DatabaseEvent;
  styles: EventTaxonomyTerm[];
}

export function EventAboutPanel({
  aboutPanelId,
  aboutTabId,
  tab,
  event,
  styles,
}: EventAboutPanelProps) {
  return (
    <div
      id={aboutPanelId}
      role="tabpanel"
      aria-labelledby={aboutTabId}
      className="event-page__panel"
      hidden={tab !== "about"}
    >
      <section>
        <h2 className="event-page__h2">About the night</h2>
        {event.description && (
          <EventDescription text={event.description} className="event-page__desc" />
        )}
        {styles.length > 0 && (
          <div className="event-page__chips event-page__styles">
            {styles.map((term) => (
              <Link
                to={`/styles/${encodeURIComponent(term.slug)}`}
                className="event-page__badge event-page__badge--chip"
                key={term.id}
              >
                {term.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      {event.host && (
        <div className="event-page__card event-page__hostcard">
          <div className="event-page__aside-label">Hosted by</div>
          <div className="event-page__host">
            <span className="event-page__avatar event-page__host-avatar">
              {event.host.charAt(0)}
            </span>
            {event.public_entities?.organizer ? (
              <Link
                className="event-page__host-name"
                to={entityHref(event.public_entities.organizer)}
              >
                {event.public_entities.organizer.name}
              </Link>
            ) : (
              <span className="event-page__host-name">{event.host}</span>
            )}
          </div>
        </div>
      )}

      <EventProvenance event={event} />
    </div>
  );
}
