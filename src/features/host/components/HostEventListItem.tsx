import { ImageOff, Calendar, MapPin, Users, QrCode } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { navigateWithViewTransition } from "../model/viewTransition";
import AdminStatusBadge from "../../admin/components/common/AdminStatusBadge";
import EventShareControls from "../../events/components/EventShareControls";
import { buildPublicEventUrl } from "../../events/model/eventSharing";
import type { DatabaseEvent } from "../../events/model/types";
import MarginMark from "../../../components/desk/MarginMark";
import { hostDeskState } from "../model/hostEvents";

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

/**
 * One entry on the host's ledger. The row is ruled, not carded: the state
 * mark hangs in the margin, the flyer is a thumb, and the actions sit in the
 * row they act on so a night never scrolls away from its controls.
 */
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
  const titleTo = canManage ? `/host/events/${event.id}` : `/events/${event.id}`;
  const navigate = useNavigate();

  return (
    <li className="host-my-events__card">
      <span className="host-my-events__card-mark">
        <MarginMark state={hostDeskState(event.status)} />
      </span>

      {/* Flyer */}
      <div className="host-my-events__card-flyer">
        {event.image_url ? (
          <img
            src={event.image_url}
            alt={`${event.title} flyer`}
            className="host-my-events__card-flyer-img"
            loading="lazy"
          />
        ) : (
          <div className="host-my-events__card-flyer-fallback">
            <ImageOff className="host-my-events__card-flyer-icon" size={18} aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="host-my-events__card-body">
        <div className="host-my-events__card-header">
          <h3
            className="host-my-events__card-title"
            style={canManage ? { viewTransitionName: `host-event-title-${event.id}` } : undefined}
          >
            <Link
              to={titleTo}
              onClick={(click) => {
                // A plain click on a managed event morphs the title into the
                // record's heading; modified clicks keep the browser's own
                // open-in-new-tab behaviour.
                if (!canManage || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
                click.preventDefault();
                navigateWithViewTransition((to) => navigate(to), titleTo);
              }}
            >
              {event.title}
            </Link>
          </h3>
          <AdminStatusBadge status={event.status} />
        </div>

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
        {hasAttendanceData ? (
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
        ) : (
          <div className="host-my-events__card-attendance">
            <span className="host-my-events__card-attendance-empty">Attendance unavailable</span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="host-my-events__card-actions">
        {canManage ? (
          <Link
            to={`/host/events/${event.id}`}
            className="host-my-events__row-action host-my-events__row-action--primary"
            viewTransition
          >
            Manage Event
          </Link>
        ) : (
          <Link to={`/events/${event.id}`} className="host-my-events__row-action">
            View Event
          </Link>
        )}
        {canManage && onDuplicate && event.organizer_id && (
          <button
            type="button"
            className="host-my-events__row-action"
            onClick={() => onDuplicate(event)}
            disabled={duplicating}
          >
            {duplicating ? "Copying…" : "Duplicate as draft"}
          </button>
        )}
        {isDraft && canManage && onDeleteDraft && (
          <button
            type="button"
            className="host-my-events__row-action host-my-events__row-action--danger"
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
    </li>
  );
}
