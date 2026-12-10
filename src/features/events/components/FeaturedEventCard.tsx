import { Fragment, type CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { EventCardDetails, EventCardTypes } from "./EventCardDetails";
import RecentlyApprovedBadge from "./RecentlyApprovedBadge";
import { formatEventCardStart } from "./eventCardDate";
import type { ScheduleXEvent } from "../../../types/events";
import { isRecentlyApproved } from "../model/recentlyApproved";
import { resolveEventFlyer } from "./event-modal/eventModalImage";
import "./Events.css";

export default function FeaturedEventCard({
  event,
  onSelect,
}: {
  event: ScheduleXEvent;
  onSelect: (event: ScheduleXEvent) => void;
}) {
  const { weekday, day, month, time } = formatEventCardStart(event.start);

  const openDetail = () => onSelect(event);

  const imageUrl = resolveEventFlyer(event);
  const showRecentlyApproved = isRecentlyApproved({
    createdAt: event.createdAt,
    sourceType: event.sourceType,
  });

  return (
    <article className="featured-card">
      <div
        className={`featured-card-media featured-card-media--${event.calendarId}`}
        style={{ backgroundImage: `url(${imageUrl})` }}
      >
        {showRecentlyApproved && <RecentlyApprovedBadge />}
        <div className="featured-card-date">
          <span>{weekday.toUpperCase()}</span>
          <strong>{day}</strong>
          <span>{month}</span>
        </div>
      </div>

      <div className="featured-card-body">
        <EventCardTypes event={event} featured />
        <h3>
          <button type="button" className="event-card-open" onClick={openDetail}>
            {event.title.split(" ").map((word, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span className="featured-card-word-mask">
                  <span className="featured-card-word" style={{ "--i": i } as CSSProperties}>{word}</span>
                </span>
              </Fragment>
            ))}
          </button>
        </h3>
        <EventCardDetails event={event} time={time} featured />
        {event.description && <p className="featured-card-description">{event.description}</p>}
        <span className="featured-card-link" aria-hidden="true">
          <span>View details</span>
          <span className="featured-card-arrow"><ArrowUpRight size={24} strokeWidth={1.75} /></span>
        </span>
      </div>
    </article>
  );
}
