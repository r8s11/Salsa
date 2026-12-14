import { EventCardDetails, EventCardTypes } from "./EventCardDetails";
import RecentlyApprovedBadge from "./RecentlyApprovedBadge";
import { formatEventCardStart } from "./eventCardDate";
import type { ScheduleXEvent } from "../../../types/events";
import { isRecentlyApproved } from "../model/recentlyApproved";
import { resolveEventFlyer } from "./event-modal/eventModalImage";
import "./Events.css";

export default function EventCard({
  event,
  onSelect,
  comparing = false,
  onToggleCompare,
}: {
  event: ScheduleXEvent;
  onSelect: (event: ScheduleXEvent) => void;
  /** True when this event is in the comparison set; the toggle stays visible. */
  comparing?: boolean;
  onToggleCompare?: (event: ScheduleXEvent) => void;
}) {
  const { month, day, weekday, time } = formatEventCardStart(event.start);

  const openDetail = () => onSelect(event);

  const imageUrl = resolveEventFlyer(event);
  const fallbackUrl = resolveEventFlyer({ ...event, imageUrl: undefined });
  const showRecentlyApproved = isRecentlyApproved({
    createdAt: event.createdAt,
    sourceType: event.sourceType,
  });

  // The title control stretches over the card; attribution links sit above
  // that hit area and remain independent keyboard targets.
  return (
    <article className="event-card">
      <div className={`event-card-thumb event-card-thumb--${event.calendarId}`}>
        <img
          className="event-card-image"
          src={imageUrl}
          alt=""
          loading="lazy"
          onError={
            event.imageUrl
              ? (imageEvent) => {
                  imageEvent.currentTarget.onerror = null;
                  imageEvent.currentTarget.src = fallbackUrl;
                }
              : undefined
          }
        />
        <EventCardTypes event={event} />
        {showRecentlyApproved && <RecentlyApprovedBadge />}
        <div className="event-card-date-overlay">
          <span className="event-card-day">{day}</span>
          <span className="event-card-monthday">
            {month}
            <br />
            {weekday}
          </span>
        </div>
      </div>

      <div className="event-card-body">
        <h3>
          <button type="button" className="event-card-open" onClick={openDetail}>
            {event.title}
          </button>
        </h3>
        <EventCardDetails event={event} time={time} />
        {onToggleCompare && (
          <button
            type="button"
            className="event-card-compare"
            aria-pressed={comparing}
            onClick={() => onToggleCompare(event)}
          >
            {comparing ? "Remove from compare" : "Compare"}
          </button>
        )}
      </div>
    </article>
  );
}
