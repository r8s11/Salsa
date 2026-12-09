import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useEventAttendees } from "../../features/host/hooks/useEventAttendees";
import type { HostAttendee, HostAttendeeInput } from "../../features/host/model/attendance";
import AttendeeFields, {
  type AttendeeFormValue,
} from "../../features/host/components/AttendeeFields";
import HostBackLink from "../../features/host/components/HostBackLink";
import HostEmptyState from "../../features/host/components/HostEmptyState";
import AdminErrorBanner from "../../features/admin/components/common/AdminErrorBanner";
import AdminLoadingState from "../../features/admin/components/common/AdminLoadingState";
import "../../styles/admin.css";
import "./HostAttendeeEditPage.css";

interface EditAttendeeFormProps {
  attendee: HostAttendee;
  rosterPath: string;
  isSaving: boolean;
  onSave: (
    updates: Pick<HostAttendeeInput, "displayName" | "email" | "category" | "partySize" | "notes">
  ) => Promise<unknown>;
}

function EditAttendeeForm({ attendee, rosterPath, isSaving, onSave }: EditAttendeeFormProps) {
  const [value, setValue] = useState<AttendeeFormValue>({
    displayName: attendee.displayName,
    email: attendee.email ?? "",
    category: attendee.category,
    partySize: attendee.partySize,
    notes: attendee.notes ?? "",
  });
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!value.displayName.trim() || isSaving) return;
    setError(null);
    try {
      await onSave({
        displayName: value.displayName.trim(),
        email: value.email.trim() || null,
        category: value.category,
        partySize: value.partySize,
        notes: value.notes.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save attendee");
    }
  }

  return (
    <form className="attendee-form" onSubmit={handleSubmit} aria-label="Edit attendee">
      <AttendeeFields value={value} onChange={setValue} disabled={isSaving} />

      {error && (
        <p className="attendee-form__error" role="alert">
          {error}
        </p>
      )}

      <div className="host-attendee-edit__actions">
        <Link to={rosterPath} className="admin-btn admin-btn--secondary">
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSaving || !value.displayName.trim()}
          className="admin-btn admin-btn--primary"
        >
          {isSaving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

export default function HostAttendeeEditPage() {
  const { eventId, attendeeId } = useParams<{ eventId: string; attendeeId: string }>();
  const navigate = useNavigate();
  const { attendees, isLoading, error, refetch, updateAttendee, isUpdating } =
    useEventAttendees(eventId);

  const rosterPath = `/host/events/${eventId}/attendees`;
  // The roster is queried per event, so an id from another event (or one the caller
  // cannot read) is simply absent. The eventId check guards against cached rows.
  const attendee = attendees.find((a) => a.id === attendeeId && a.eventId === eventId);

  return (
    <div className="admin-shell">
      <div className="host-attendee-edit">
        <HostBackLink to={rosterPath}>Back to Attendees</HostBackLink>

        <h1 className="host-attendee-edit__title">Edit Attendee</h1>

        {isLoading && <AdminLoadingState message="Loading attendee…" />}

        {error && <AdminErrorBanner message={error} onRetry={() => refetch()} />}

        {!isLoading && !error && !attendee && (
          <HostEmptyState
            title="Attendee not found"
            action={
              <Link to={rosterPath} className="admin-btn admin-btn--secondary">
                Back to roster
              </Link>
            }
          >
            <p>
              This attendee is not on this event&apos;s roster, or you do not have access to it.
            </p>
          </HostEmptyState>
        )}

        {!isLoading && !error && attendee && (
          <EditAttendeeForm
            key={attendee.id}
            attendee={attendee}
            rosterPath={rosterPath}
            isSaving={isUpdating}
            onSave={async (updates) => {
              await updateAttendee({ attendeeId: attendee.id, updates });
              navigate(rosterPath);
            }}
          />
        )}
      </div>
    </div>
  );
}
