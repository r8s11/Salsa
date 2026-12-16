import { Link } from "react-router-dom";
import type { Dispatch, SetStateAction } from "react";
import { Edit3, Trash2 } from "lucide-react";
import { formatAttendeeCategory } from "../model/attendance";
import type { HostAttendee, AttendeeCategory } from "../model/attendance";

const CATEGORY_BADGE_CLASS: Record<AttendeeCategory, string> = {
  registered: "badge--blue",
  guest: "badge--gray",
  comp: "badge--green",
  staff: "badge--yellow",
  performer: "badge--purple",
  instructor: "badge--cyan",
  walk_in: "badge--orange",
};

export interface HostAttendeeTableProps {
  visible: HostAttendee[];
  eventId: string | undefined;
  setRemoveTarget: Dispatch<SetStateAction<{ id: string; displayName: string } | null>>;
  pendingRemoveId: string | null;
}

export function HostAttendeeTable({
  visible,
  eventId,
  setRemoveTarget,
  pendingRemoveId,
}: HostAttendeeTableProps) {
  return (
    <table className="attendee-table">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Category</th>
          <th scope="col">Party</th>
          <th scope="col">Email</th>
          <th scope="col">Notes</th>
          <th scope="col" className="attendee-table__actions-col">
            Actions
          </th>
        </tr>
      </thead>
      <tbody>
        {visible.map((attendee) => (
          <tr key={attendee.id}>
            <td className="attendee-table__name">{attendee.displayName}</td>
            <td>
              <span className={`attendee-badge ${CATEGORY_BADGE_CLASS[attendee.category]}`}>
                {formatAttendeeCategory(attendee.category)}
              </span>
            </td>
            <td className="attendee-table__center">{attendee.partySize}</td>
            <td className="attendee-table__muted">{attendee.email ?? "—"}</td>
            <td className="attendee-table__muted">{attendee.notes ?? "—"}</td>
            <td className="attendee-table__actions">
              <Link
                to={`/host/events/${eventId}/attendees/${attendee.id}/edit`}
                className="attendee-action-btn"
                aria-label={`Edit ${attendee.displayName}`}
              >
                <Edit3 size={14} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="attendee-action-btn attendee-action-btn--danger"
                onClick={() =>
                  setRemoveTarget({ id: attendee.id, displayName: attendee.displayName })
                }
                disabled={pendingRemoveId === attendee.id}
                aria-label={`Remove ${attendee.displayName}`}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
