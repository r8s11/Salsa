import AdminConfirmDialog from "../common/AdminConfirmDialog";
import AdminDuplicateEventDialog from "./AdminDuplicateEventDialog";
import type { DatabaseEvent } from "../../../events/model/types";

/**
 * The three dialogs the events list can open at once: a bulk reject, a
 * duplicate, and a flyer removal. Each reports back through its own callbacks
 * so the page keeps owning the request, not the copy.
 */
export default function AdminEventsDialogs({
  bulkReject,
  duplicate,
  removeFlyer,
}: {
  bulkReject: {
    open: boolean;
    count: number;
    busy: boolean;
    onConfirm: () => void;
    onCancel: () => void;
  };
  duplicate: {
    event: DatabaseEvent | null;
    busy: boolean;
    error: string | null;
    onConfirm: (input: { date: string; time: string; publish: boolean }) => void;
    onCancel: () => void;
  };
  removeFlyer: {
    event: DatabaseEvent | null;
    busy: boolean;
    onConfirm: () => void;
    onCancel: () => void;
  };
}) {
  return (
    <>
      {bulkReject.open && (
        <AdminConfirmDialog
          title={`Reject ${bulkReject.count} event${bulkReject.count === 1 ? "" : "s"}?`}
          body="They will be hidden from the public calendar. You can approve them again later."
          confirmLabel={`Reject ${bulkReject.count}`}
          cancelLabel="Keep reviewing"
          tone="danger"
          isBusy={bulkReject.busy}
          onConfirm={bulkReject.onConfirm}
          onCancel={bulkReject.onCancel}
        />
      )}

      {duplicate.event && (
        <AdminDuplicateEventDialog
          event={duplicate.event}
          isBusy={duplicate.busy}
          error={duplicate.error}
          onConfirm={(input) => duplicate.onConfirm(input)}
          onCancel={duplicate.onCancel}
        />
      )}

      {removeFlyer.event && (
        <AdminConfirmDialog
          title="Remove flyer"
          body={`Remove the flyer from "${removeFlyer.event.title}"? The event will show the default image.`}
          confirmLabel="Remove flyer"
          tone="danger"
          isBusy={removeFlyer.busy}
          onConfirm={removeFlyer.onConfirm}
          onCancel={removeFlyer.onCancel}
        />
      )}
    </>
  );
}
