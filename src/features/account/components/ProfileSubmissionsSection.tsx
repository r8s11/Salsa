import { Link } from "react-router-dom";
import {
  formatEventDate,
  formatEventDay,
  formatEventMonth,
  formatEventTime,
  formatEventWeekday,
} from "../model/profileEventDates";
import { eventTypeLabels } from "../../events/model/eventTypeDisplay";
import { getEventTypes } from "../../events/model/types";
import type { DatabaseEvent } from "../../events/model/types";

export interface ProfileSubmissionsSectionProps {
  allEvents: DatabaseEvent[];
  isLoading: boolean;
}

export function ProfileSubmissionsSection({
  allEvents,
  isLoading,
}: ProfileSubmissionsSectionProps) {
  return (
    <section className="profile-submissions" aria-labelledby="submissions-heading">
      <div className="profile-submissions-header">
        <h2 id="submissions-heading" className="profile-subsection-title">
          My submissions
        </h2>
      </div>

      {allEvents.length === 0 && !isLoading && (
        <p className="profile-empty">
          You haven't submitted any events yet. <Link to="/submit">Submit one</Link>.
        </p>
      )}

      {allEvents.length > 0 && (
        <div className="profile-submissions-list">
          {allEvents.map((event) => (
            <div key={event.id} className="profile-submission-row">
              <div className="profile-submission-date-block">
                <span className="profile-submission-day">{formatEventDay(event.event_date)}</span>
                <span className="profile-submission-month">
                  {formatEventMonth(event.event_date)}
                </span>
              </div>
              <div className="profile-submission-info">
                <h3 className="profile-submission-title">{event.title}</h3>
                <p className="profile-submission-meta">
                  {eventTypeLabels(getEventTypes(event)).join(", ") || "Event"} ·{" "}
                  {formatEventWeekday(event.event_date)}, {formatEventDate(event.event_date)} ·{" "}
                  {formatEventTime(event)}
                </p>
                <p className="profile-submission-location">
                  {event.city
                    .replace(
                      /(^|-)([a-z])/g,
                      (_match, _separator, letter: string) => ` ${letter.toUpperCase()}`
                    )
                    .trim()}
                  {event.location ? ` · ${event.location}` : ""}
                </p>
              </div>
              <div className="profile-submission-right">
                <span
                  className={`profile-submission-badge profile-submission-badge--${event.status}`}
                >
                  {event.status}
                </span>
                <div className="profile-submission-links">
                  {event.status === "approved" && (
                    <Link
                      to={`/calendar?event=${event.id}&city=${event.city}`}
                      className="profile-submission-link"
                    >
                      View on calendar
                    </Link>
                  )}
                  {(event.status === "pending" || event.status === "rejected") && (
                    <Link to={`/profile/edit/${event.id}`} className="profile-submission-link">
                      Edit
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
