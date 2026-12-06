import AdminConfirmDialog from "../common/AdminConfirmDialog";
import type { DatabaseEvent } from "../../../events/model/types";

export type DecisionKind = "take-down" | "reject" | "cancel" | "archive" | "delete";

const TITLE: Record<DecisionKind, string> = {
  "take-down": "Take down this event?",
  reject: "Reject this event?",
  cancel: "Cancel this event?",
  archive: "Archive this event?",
  delete: "Delete this event?",
};

const CONFIRM: Record<DecisionKind, string> = {
  "take-down": "Take down",
  reject: "Reject event",
  cancel: "Cancel event",
  archive: "Archive event",
  delete: "Delete event",
};

function bodyFor(kind: DecisionKind, title: string): string {
  switch (kind) {
    case "take-down":
      return `"${title}" will be archived and hidden from the public. Your reason is recorded in the audit log and is not shown to the submitter.`;
    case "reject":
      return `"${title}" will be hidden from the public calendar. You can approve it again later.`;
    case "cancel":
      return `"${title}" will be marked cancelled. It stays visible in the admin list and is removed from the public calendar.`;
    case "archive":
      return `"${title}" will be moved to Archived and hidden from the main event list. You can restore it later.`;
    case "delete":
      return `"${title}" will be permanently deleted. This cannot be undone.`;
  }
}

/**
 * One confirm surface for every single-event decision, so the copy, tone and
 * reason rules for a take-down cannot drift from a cancel.
 */
export default function AdminEventDecisionDialog({
  kind,
  event,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  kind: DecisionKind;
  event: DatabaseEvent;
  busy: boolean;
  error?: string | null;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
}) {
  return (
    <AdminConfirmDialog
      title={TITLE[kind]}
      body={bodyFor(kind, event.title)}
      confirmLabel={CONFIRM[kind]}
      tone={kind === "archive" ? "neutral" : "danger"}
      cancelLabel={kind === "cancel" ? "Keep event" : undefined}
      reasonField={
        kind === "take-down"
          ? { label: "Reason for taking this down", required: true }
          : kind === "cancel"
            ? { label: "Reason (optional)", required: false }
            : undefined
      }
      error={kind === "take-down" ? error : undefined}
      isBusy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
