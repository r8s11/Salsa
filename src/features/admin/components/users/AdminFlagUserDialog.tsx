import { useId, useRef, useState } from "react";
import { displayNameFor, type AdminUserRow } from "../../model/usersQuery";
import { useAccessibleDialog } from "../../../../shared/a11y/useAccessibleDialog";
import "../common/AdminDialog.css";
import "./AdminFlagUserDialog.css";

interface AdminFlagUserDialogProps {
  user: AdminUserRow;
  isBusy: boolean;
  error: string | null;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

const REASONS = [
  "Spam",
  "Suspicious organizer activity",
  "Repeated inaccurate submissions",
  "Harassment",
  "Other",
];

export default function AdminFlagUserDialog({
  user,
  isBusy,
  error,
  onConfirm,
  onCancel,
}: AdminFlagUserDialogProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState("");

  const { onKeyDown, onBackdropClick, onDialogClick } = useAccessibleDialog({
    dialogRef,
    onDismiss: onCancel,
    isBusy,
    initialFocusRef: selectRef,
  });

  const notesRequired = reason === "Other";
  const confirmDisabled = isBusy || (notesRequired && notes.trim() === "");

  const handleConfirm = () => {
    const trimmedNotes = notes.trim();
    onConfirm(trimmedNotes ? `${reason} — ${trimmedNotes}` : reason);
  };

  return (
    <div className="admin-dialog-overlay admin-flag-user-dialog__overlay" onClick={onBackdropClick}>
      <div
        ref={dialogRef}
        className="admin-flag-user-dialog admin-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={error ? `${descId} ${titleId}-error` : descId}
        onKeyDown={onKeyDown}
        onClick={onDialogClick}
      >
        <h2 id={titleId}>
          Flag {user.username ? `@${user.username}` : displayNameFor(user)} for review?
        </h2>
        <p id={descId}>Flagging is an internal review state. It does not restrict the account.</p>

        <div className="admin-field">
          <label htmlFor="admin-flag-reason">Reason</label>
          <select
            id="admin-flag-reason"
            ref={selectRef}
            className="admin-select"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            {REASONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-field">
          <label htmlFor="admin-flag-notes">
            {notesRequired ? "Notes (required)" : "Notes (optional)"}
          </label>
          <textarea
            id="admin-flag-notes"
            className="admin-textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>

        {error && (
          <p id={`${titleId}-error`} className="admin-field__error" role="alert">
            {error}
          </p>
        )}

        <div className="admin-dialog-actions">
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={handleConfirm}
            disabled={confirmDisabled}
          >
            {isBusy ? "Working…" : "Flag account"}
          </button>
        </div>
      </div>
    </div>
  );
}
