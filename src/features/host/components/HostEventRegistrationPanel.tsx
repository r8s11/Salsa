import { Link } from "react-router-dom";
import type { Dispatch, SetStateAction } from "react";
import { Users, ExternalLink, QrCode, Ticket } from "lucide-react";
import { setRegistrationOpen as saveRegistrationOpen } from "../../registration/api/registrationRepo";
import type { DatabaseEvent } from "../../events/model/types";
import type { HostAttendee, HostCheckIn } from "../model/attendance";

export interface HostEventRegistrationPanelProps {
  event: DatabaseEvent;
  attendees: HostAttendee[];
  currentRegistrationOpen: boolean;
  registrationBusy: boolean;
  setRegistrationError: Dispatch<SetStateAction<string | null>>;
  setRegistrationBusy: Dispatch<SetStateAction<boolean>>;
  setRegistrationOverride: Dispatch<SetStateAction<boolean | null>>;
  registrationError: string | null;
  checkIns: HostCheckIn[];
  canEdit: boolean | undefined;
}

export function HostEventRegistrationPanel({
  event,
  attendees,
  currentRegistrationOpen,
  registrationBusy,
  setRegistrationError,
  setRegistrationBusy,
  setRegistrationOverride,
  registrationError,
  checkIns,
  canEdit,
}: HostEventRegistrationPanelProps) {
  return (
    <article className="admin-card host-event-detail__operations">
      <h2>Event Operations</h2>
      <div className="host-event-detail__operations-grid">
        <Link
          to={`/host/events/${event.id}/attendees`}
          className="host-event-detail__operation-card"
        >
          <div className="host-event-detail__operation-icon">
            <Users size={20} aria-hidden="true" />
          </div>
          <div className="host-event-detail__operation-content">
            <h3>Attendees</h3>
            <p>
              {attendees.length === 0
                ? "No attendees yet."
                : `${attendees.length} ${attendees.length === 1 ? "person" : "people"} on the roster.`}
            </p>
          </div>
          <ExternalLink
            size={14}
            aria-hidden="true"
            className="host-event-detail__operation-link"
          />
        </Link>
        <div className="host-event-detail__operation-card">
          <div className="host-event-detail__operation-icon">
            <Users size={20} aria-hidden="true" />
          </div>
          <div className="host-event-detail__operation-content">
            <h3>Free registration</h3>
            <p>
              {event.status !== "approved"
                ? "Available once the event is approved."
                : currentRegistrationOpen
                  ? "Open: the public form is taking names."
                  : "Closed: guests can only be added by you."}
            </p>
            {event.status === "approved" && (
              <>
                <button
                  type="button"
                  className="host-event-detail__operation-action"
                  disabled={registrationBusy}
                  aria-pressed={currentRegistrationOpen}
                  onClick={async () => {
                    setRegistrationError(null);
                    setRegistrationBusy(true);
                    try {
                      await saveRegistrationOpen(event.id, !currentRegistrationOpen);
                      setRegistrationOverride(!currentRegistrationOpen);
                    } catch (failure) {
                      setRegistrationError(
                        failure instanceof Error
                          ? failure.message
                          : "We couldn't change registration."
                      );
                    } finally {
                      setRegistrationBusy(false);
                    }
                  }}
                >
                  {registrationBusy
                    ? "Saving…"
                    : currentRegistrationOpen
                      ? "Close registration"
                      : "Open registration"}
                </button>
                {currentRegistrationOpen && (
                  <Link to={`/events/${event.id}/register`}>View the public form</Link>
                )}
                {registrationError && <p role="alert">{registrationError}</p>}
              </>
            )}
          </div>
        </div>

        <Link
          to={`/host/events/${event.id}/check-in`}
          className="host-event-detail__operation-card"
        >
          <div className="host-event-detail__operation-icon">
            <QrCode size={20} aria-hidden="true" />
          </div>
          <div className="host-event-detail__operation-content">
            <h3>Check-in</h3>
            <p>
              {checkIns.filter((c) => !c.reversedAt).length === 0
                ? "No one checked in yet."
                : `${checkIns.filter((c) => !c.reversedAt).length} checked in.`}
            </p>
          </div>
          <ExternalLink
            size={14}
            aria-hidden="true"
            className="host-event-detail__operation-link"
          />
        </Link>

        {canEdit && (
          <Link
            to={`/host/events/${event.id}/tickets`}
            className="host-event-detail__operation-card"
          >
            <div className="host-event-detail__operation-icon">
              <Ticket size={20} aria-hidden="true" />
            </div>
            <div className="host-event-detail__operation-content">
              <h3>Ticket types</h3>
              <p>Create and manage ticket options for this event.</p>
            </div>
            <ExternalLink
              size={14}
              aria-hidden="true"
              className="host-event-detail__operation-link"
            />
          </Link>
        )}
      </div>
    </article>
  );
}
