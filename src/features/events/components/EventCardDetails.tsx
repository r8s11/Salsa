import { Clock, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { ScheduleXEvent } from "../../../types/events";
import { entityHref } from "../../entities/model";
import { eventTypeCardLabel, scheduleXEventTypes } from "../model/eventTypeDisplay";
import EventEntityLinks from "./EventEntityLinks";

export function EventCardTypes({ event, featured = false }: { event: ScheduleXEvent; featured?: boolean }) {
  return (
    <span className={featured ? "event-type-list" : "event-card-chips"}>
      {scheduleXEventTypes(event).map((type) => (
        <span key={type} className={featured ? `event-type ${type}` : `event-card-chip event-card-chip--${type}`}>
          {eventTypeCardLabel(type)}
        </span>
      ))}
    </span>
  );
}

export function EventCardDetails({ event, time, featured = false }: {
  event: ScheduleXEvent;
  time: string;
  featured?: boolean;
}) {
  const { location, publicEntities } = event;
  const venue = publicEntities?.venue;
  const placeName = venue?.name ?? location;
  const place = featured ? placeName : <span className="event-card-location-name">{placeName}</span>;
  const iconSize = featured ? 14 : 13;

  return (
    <>
      <div className={featured ? "featured-card-meta" : "event-card-meta"}>
        <span>
          <Clock size={iconSize} aria-hidden="true" /> {time}
        </span>
        {location && (
          <span className={featured ? undefined : "event-card-location"}>
            <MapPin size={iconSize} aria-hidden="true" />{featured && " "}
            {venue ? <Link className="event-card-entity" to={entityHref(venue)}>{place}</Link> : place}
          </span>
        )}
      </div>
      {/* Card feeds are already city-scoped; the city link only repeats the feed. */}
      <EventEntityLinks entities={publicEntities} omit={["venue", "city"]} />
    </>
  );
}
