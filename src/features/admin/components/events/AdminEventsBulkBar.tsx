import { Check, X } from "lucide-react";

/** The dock that appears once rows are selected: approve, reject, or clear. */
export default function AdminEventsBulkBar({
  count,
  busy,
  onApprove,
  onReject,
  onClear,
}: {
  count: number;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onClear: () => void;
}) {
  return (
    <div className="admin-events-bulkbar" role="region" aria-label="Bulk decisions">
      <p className="admin-events-bulkbar__count">{count} selected</p>
      <div className="admin-events-bulkbar__actions">
        <button
          type="button"
          className="admin-events-decision admin-events-decision--approve"
          disabled={busy}
          onClick={onApprove}
        >
          <Check size={14} aria-hidden="true" />
          Approve {count}
        </button>
        <button
          type="button"
          className="admin-events-decision admin-events-decision--reject"
          disabled={busy}
          onClick={onReject}
        >
          <X size={14} aria-hidden="true" />
          Reject {count}
        </button>
        <button type="button" className="admin-btn admin-btn--ghost" disabled={busy} onClick={onClear}>
          Clear selection
        </button>
      </div>
    </div>
  );
}
