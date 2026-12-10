import type { OfferingStatus } from "../model";
import WorkspaceField from "./WorkspaceField";

export function OfferingDurationField({ value, error, onChange }: {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <WorkspaceField label="Duration (minutes)" error={error}>
      {(control) => (
        <input
          {...control}
          className="admin-input"
          inputMode="numeric"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </WorkspaceField>
  );
}

export function OfferingStatusNotes({ status, notes, notesError, onStatusChange, onNotesChange }: {
  status: OfferingStatus;
  notes: string;
  notesError?: string;
  onStatusChange: (status: OfferingStatus) => void;
  onNotesChange: (notes: string) => void;
}) {
  return (
    <>
      <WorkspaceField label="Status">
        {(control) => (
          <select
            {...control}
            className="admin-select"
            value={status}
            onChange={(event) => onStatusChange(event.target.value as OfferingStatus)}
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>
        )}
      </WorkspaceField>
      <WorkspaceField label="Notes" error={notesError} wide>
        {(control) => (
          <textarea
            {...control}
            className="admin-textarea"
            rows={3}
            value={notes}
            onChange={(event) => onNotesChange(event.target.value)}
          />
        )}
      </WorkspaceField>
    </>
  );
}
