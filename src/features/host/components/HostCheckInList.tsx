import { CheckCircle2, Undo2 } from "lucide-react";
import { formatTime, type HostAttendee, type HostCheckIn } from "../model/attendance";

export interface HostCheckInListProps {
  filtered: HostAttendee[];
  activeByAttendee: Map<string, HostCheckIn>;
  handleUndo: (checkInId: string) => Promise<void>;
  isMutating: boolean;
  handleCheckIn: (attendeeId: string) => Promise<void>;
}

export function HostCheckInList({
  filtered,
  activeByAttendee,
  handleUndo,
  isMutating,
  handleCheckIn,
}: HostCheckInListProps) {
  return (
    <div className="host-checkin__roster">
      {filtered.map((attendee) => {
        const activeCheckIn = activeByAttendee.get(attendee.id);
        return (
          <div
            key={attendee.id}
            className={`host-checkin__card ${activeCheckIn ? "host-checkin__card--checked-in" : ""}`}
          >
            <div className="host-checkin__card-info">
              <span className="host-checkin__card-name">{attendee.displayName}</span>
              <span className="host-checkin__card-meta">
                {attendee.category.replace("_", " ")}
                {attendee.partySize > 1 && ` · +${attendee.partySize - 1}`}
              </span>
            </div>
            <div className="host-checkin__card-actions">
              {activeCheckIn ? (
                <>
                  <span className="host-checkin__checked-badge">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Checked in
                  </span>
                  <span className="host-checkin__checked-time">
                    Arrived {formatTime(activeCheckIn.checkedInAt)}
                  </span>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary host-checkin__undo-btn"
                    onClick={() => handleUndo(activeCheckIn.id)}
                    disabled={isMutating}
                    aria-label={`Undo check-in for ${attendee.displayName}`}
                  >
                    <Undo2 size={14} aria-hidden="true" />
                    Undo check-in
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="admin-btn admin-btn--primary host-checkin__checkin-btn"
                  onClick={() => handleCheckIn(attendee.id)}
                  disabled={isMutating}
                  aria-label={`Check in ${attendee.displayName}`}
                >
                  Check In
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
