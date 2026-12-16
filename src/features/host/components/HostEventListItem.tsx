import { ImageOff, Calendar, MapPin, Users, QrCode } from "lucide-react";
import { Link } from "react-router-dom";
import AdminStatusBadge from "../../admin/components/common/AdminStatusBadge";
import EventShareControls from "../../events/components/EventShareControls";
import { buildPublicEventUrl } from "../../events/model/eventSharing";
import type { DatabaseEvent } from "../../events/model/types";

export interface HostEventListItemProps {
  event: DatabaseEvent;
  canManage: boolean;
  dateLabel: string;
  draftLabel: string;
  attendeeCount: number | null;
  checkedInCount: number | null;
  onDuplicate: ((event: DatabaseEvent) => void) | undefined;
  duplicating: boolean | undefined;
  isDraft: boolean;
  onDeleteDraft: ((event: DatabaseEvent) => void) | undefined;
  deleting: boolean | undefined;
}

export function HostEventListItem({
  event,
  canManage,
  dateLabel,
  draftLabel,
  attendeeCount,
  checkedInCount,
  onDuplicate,
  duplicating,
  isDraft,
  onDeleteDraft,
  deleting,
}: HostEventListItemProps) {
  const hasAttendanceData = attendeeCount !== null;
  return (
    <li className="host-my-events__card">
      {/* Flyer */}
      <div className="host-my-events__card-flyer">
        {event.image_url ? (
          <img
            src={event.image_url}
            alt={`${event.title} flyer`}
            className="host-my-events__card-flyer-img"
          />
        ) : (
          <div className="host-my-events__card-flyer-fallback">
            <ImageOff className="host-my-events__card-flyer-icon" size={22} aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="host-my-events__card-body">
        <div className="host-my-events__card-header">
          <AdminStatusBadge status={event.status} />
        </div>

        <h3 className="host-my-events__card-title">
          <Link to={canManage ? `/host/events/${event.id}` : `/events/${event.id}`}>
            {event.title}
          </Link>
        </h3>

        <div className="host-my-events__card-meta">
          <span className="host-my-events__card-date">
            <Calendar size={13} aria-hidden="true" />
            {dateLabel}
          </span>
          {event.location && (
            <span className="host-my-events__card-location">
              <MapPin size={13} aria-hidden="true" />
              {event.location}
            </span>
          )}
          {draftLabel && <span className="host-my-events__card-draft-age">{draftLabel}</span>}
        </div>

        {/* Attendance summary */}
        {hasAttendanceData && (
          <div className="host-my-events__card-attendance">
            {attendeeCount === 0 && checkedInCount === 0 ? (
              <span className="host-my-events__card-attendance-empty">No attendees yet</span>
            ) : (
              <>
                <span className="host-my-events__card-stat">
                  <Users size={13} aria-hidden="true" />
                  {attendeeCount} {attendeeCount === 1 ? "attendee" : "attendees"}
                </span>
                {checkedInCount !== null && checkedInCount > 0 && (
                  <span className="host-my-events__card-stat">
                    <QrCode size={13} aria-hidden="true" />
                    {checkedInCount} checked in
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {!hasAttendanceData && (
          <div className="host-my-events__card-attendance">
            <span className="host-my-events__card-attendance-empty">Attendance unavailable</span>
          </div>
        )}

        {/* Actions */}
        <div className="host-my-events__card-actions">
          {canManage ? (
            <Link
              to={`/host/events/${event.id}`}
              className="admin-btn admin-btn--primary host-my-events__card-btn"
            >
              Manage Event
            </Link>
          ) : (
            <Link
              to={`/events/${event.id}`}
              className="admin-btn admin-btn--secondary host-my-events__card-btn"
            >
              View Event
            </Link>
          )}
          {canManage && onDuplicate && event.organizer_id && (
            <button
              type="button"
              className="admin-btn admin-btn--secondary host-my-events__card-btn"
              onClick={() => onDuplicate(event)}
              disabled={duplicating}
            >
              {duplicating ? "Copying…" : "Duplicate as draft"}
            </button>
          )}
          {isDraft && canManage && onDeleteDraft && (
            <button
              type="button"
              className="admin-btn admin-btn--secondary host-my-events__card-btn"
              onClick={() => onDeleteDraft(event)}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete draft"}
            </button>
          )}
          {event.status === "approved" && (
            <EventShareControls
              compact
              url={buildPublicEventUrl(event.id)}
              title={event.title}
              dateLabel={dateLabel}
              location={event.location}
            />
          )}
        </div>
      </div>
    </li>
  );
}
