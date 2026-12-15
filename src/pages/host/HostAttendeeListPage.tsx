import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { UserPlus, Trash2, Edit3 } from "lucide-react";
import { useEventAttendees } from "../../features/host/hooks/useEventAttendees";
import { ContextHelp } from "../../features/help/ContextHelp";
import {
  formatAttendeeCategory,
  type AttendeeCategory,
  type HostAttendeeInput,
} from "../../features/host/model/attendance";
import { filterAttendees } from "../../features/host/model/attendeeFilter";
import AttendeeFields, {
  type AttendeeFormValue,
} from "../../features/host/components/AttendeeFields";
import HostBackLink from "../../features/host/components/HostBackLink";
import HostEmptyState from "../../features/host/components/HostEmptyState";
import AdminErrorBanner from "../../features/admin/components/common/AdminErrorBanner";
import AdminLoadingState from "../../features/admin/components/common/AdminLoadingState";
import { useAccessibleDialog } from "../../shared/a11y/useAccessibleDialog";
import "../../styles/admin.css";
import "./HostAttendeeListPage.css";

const CATEGORY_BADGE_CLASS: Record<AttendeeCategory, string> = {
  registered: "badge--blue",
  guest: "badge--gray",
  comp: "badge--green",
  staff: "badge--yellow",
  performer: "badge--purple",
  instructor: "badge--cyan",
  walk_in: "badge--orange",
};

const EMPTY_ATTENDEE: AttendeeFormValue = {
  displayName: "",
  email: "",
  category: "guest",
  partySize: 1,
  notes: "",
};

interface AddAttendeeFormProps {
  onAdd: (input: HostAttendeeInput) => Promise<unknown>;
  isAdding: boolean;
}

function AddAttendeeForm({ onAdd, isAdding }: AddAttendeeFormProps) {
  const [value, setValue] = useState<AttendeeFormValue>(EMPTY_ATTENDEE);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!value.displayName.trim()) return;
    try {
      await onAdd({
        displayName: value.displayName.trim(),
        email: value.email.trim() || null,
        category: value.category,
        partySize: value.partySize,
        notes: value.notes.trim() || null,
      });
      setValue(EMPTY_ATTENDEE);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add attendee");
    }
  }

  return (
    <form className="attendee-form" onSubmit={handleSubmit}>
      <h3 className="attendee-form__title">
        <UserPlus size={16} aria-hidden="true" />
        Add Attendee
      </h3>

      <AttendeeFields value={value} onChange={setValue} />

      {error && (
        <p className="attendee-form__error" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isAdding || !value.displayName.trim()}
        className="admin-btn admin-btn--primary"
      >
        {isAdding ? "Adding…" : "Add Attendee"}
      </button>
    </form>
  );
}

export default function HostAttendeeListPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { attendees, isLoading, error, refetch, addAttendee, isAdding, deleteAttendee } =
    useEventAttendees(eventId);

  const totalPartySize = attendees.reduce((sum, a) => sum + a.partySize, 0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AttendeeCategory | "all">("all");
  const filterId = useId();
  // The list is narrowed in one place, so the rows, the count and the
  // "nothing matches" message always describe the same set.
  const visible = useMemo(() => filterAttendees(attendees, query, category), [attendees, query, category]);
  const filtering = query.trim() !== "" || category !== "all";

  const [removeTarget, setRemoveTarget] = useState<{ id: string; displayName: string } | null>(
    null
  );
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  async function confirmRemove() {
    if (!removeTarget || pendingRemoveId) return;
    setRemoveError(null);
    setPendingRemoveId(removeTarget.id);
    try {
      await deleteAttendee(removeTarget.id);
      setRemoveTarget(null);
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setPendingRemoveId(null);
    }
  }

  return (
    <div className="admin-shell">
      <div className="host-attendee-list">
        <HostBackLink to={`/host/events/${eventId}`}>Back to Event</HostBackLink>

        <h1 className="host-attendee-list__title">Event Attendees</h1>
        <ContextHelp context={{ surface: "host-door" }} />
        <p className="host-attendee-list__subtitle">
          {filtering ? `${visible.length} of ${attendees.length}` : attendees.length}{" "}
          {attendees.length === 1 ? "entry" : "entries"}
          {totalPartySize > 0 && ` · ${totalPartySize} total headcount`}
        </p>

        {attendees.length > 0 && (
          <div className="attendee-filters" role="search" aria-label="Find an attendee">
            <label className="attendee-filters__field" htmlFor={`${filterId}-query`}>
              Search
              <input
                id={`${filterId}-query`}
                type="search"
                value={query}
                placeholder="Name, email or note"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label className="attendee-filters__field" htmlFor={`${filterId}-category`}>
              Category
              <select
                id={`${filterId}-category`}
                value={category}
                onChange={(event) => setCategory(event.target.value as AttendeeCategory | "all")}
              >
                <option value="all">All categories</option>
                {(["registered", "guest", "comp", "staff", "performer", "instructor", "walk_in"] as const).map((value) => (
                  <option key={value} value={value}>{formatAttendeeCategory(value)}</option>
                ))}
              </select>
            </label>
          </div>
        )}

        <AddAttendeeForm onAdd={addAttendee} isAdding={isAdding} />

        {isLoading && <AdminLoadingState message="Loading attendees…" />}

        {error && <AdminErrorBanner message={error} onRetry={() => refetch()} />}

        {!isLoading && !error && attendees.length === 0 && (
          <HostEmptyState>
            <p>No attendees yet. Add your first attendee above.</p>
          </HostEmptyState>
        )}

        {!isLoading && !error && attendees.length > 0 && visible.length === 0 && (
          <p className="host-attendee-list__no-match" role="status">
            No attendees match this search. Clear it to see all {attendees.length}.
          </p>
        )}

        {!isLoading && visible.length > 0 && (
          <div className="attendee-table-wrap">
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
          </div>
        )}
        {removeTarget && (
          <RemoveAttendeeDialog
            displayName={removeTarget.displayName}
            isBusy={pendingRemoveId === removeTarget.id}
            error={removeError}
            onConfirm={confirmRemove}
            onCancel={() => {
              setRemoveTarget(null);
              setRemoveError(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

interface RemoveAttendeeDialogProps {
  displayName: string;
  isBusy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

function RemoveAttendeeDialog({
  displayName,
  isBusy,
  error,
  onConfirm,
  onCancel,
}: RemoveAttendeeDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { onKeyDown, onBackdropClick, onDialogClick } = useAccessibleDialog({
    dialogRef,
    onDismiss: onCancel,
    isBusy,
    initialFocusRef: cancelRef,
  });

  return (
    <div className="attendee-remove-overlay" onClick={onBackdropClick} role="presentation">
      <div
        className="attendee-remove-dialog"
        ref={dialogRef}
        onClick={onDialogClick}
        onKeyDown={onKeyDown}
        role="dialog"
        aria-modal="true"
        aria-labelledby="remove-attendee-title"
        aria-describedby="remove-attendee-body"
      >
        <h2 id="remove-attendee-title">Remove attendee &ldquo;{displayName}&rdquo;?</h2>
        <p id="remove-attendee-body">This removes their attendance record from this event.</p>
        {error && (
          <p className="attendee-remove-dialog__error" role="alert">
            {error}
          </p>
        )}
        <div className="attendee-remove-dialog__actions">
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            ref={cancelRef}
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--danger"
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? "Removing…" : "Remove attendee"}
          </button>
        </div>
      </div>
    </div>
  );
}
