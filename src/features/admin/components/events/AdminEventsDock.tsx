import AdminEventsBulkBar from "./AdminEventsBulkBar";
import AdminUndoNotice from "./AdminUndoNotice";

type Notice = { id: number; message: string; undo?: (() => void) | null } | null;

/**
 * The bottom dock of the events list. The status line stays mounted so assistive
 * tech announces each outcome, whether or not a bulk bar or undo prompt is up.
 */
export default function AdminEventsDock({
  message,
  bulk,
  notice,
  onDismissNotice,
}: {
  message: string;
  bulk: {
    count: number;
    busy: boolean;
    onApprove: () => void;
    onReject: () => void;
    onClear: () => void;
  } | null;
  notice: Notice;
  onDismissNotice: () => void;
}) {
  return (
    <div className="admin-events-dock">
      {/* Always mounted so assistive tech announces each outcome as it changes. */}
      <div role="status" aria-live="polite" className="admin-visually-hidden">
        {message}
      </div>
      {bulk && bulk.count > 0 && (
        <AdminEventsBulkBar
          count={bulk.count}
          busy={bulk.busy}
          onApprove={bulk.onApprove}
          onReject={bulk.onReject}
          onClear={bulk.onClear}
        />
      )}
      {notice && (
        <AdminUndoNotice
          key={notice.id}
          message={notice.message}
          onUndo={notice.undo ?? undefined}
          onDismiss={onDismissNotice}
        />
      )}
    </div>
  );
}
