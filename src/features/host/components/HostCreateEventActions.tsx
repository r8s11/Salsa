import { Link } from "react-router-dom";
import type { Dispatch, SetStateAction } from "react";
import { hasEventResponsibilityAck } from "../../events/model/eventResponsibility";
import type { EventResponsibilityAck } from "../../events/model/eventResponsibility";

export interface HostCreateEventActionsProps {
  setPreviewOpen: Dispatch<SetStateAction<boolean>>;
  isSaving: boolean;
  acknowledgement: EventResponsibilityAck;
}

export function HostCreateEventActions({
  setPreviewOpen,
  isSaving,
  acknowledgement,
}: HostCreateEventActionsProps) {
  return (
    <div className="host-create-event__actions">
      <button
        type="button"
        className="admin-btn admin-btn--secondary"
        onClick={() => setPreviewOpen(true)}
      >
        Preview event
      </button>
      <Link to="/host/events" className="admin-btn admin-btn--secondary">
        Cancel
      </Link>
      <button
        type="submit"
        value="draft"
        className="admin-btn admin-btn--secondary"
        disabled={isSaving}
      >
        {isSaving ? "Saving…" : "Save Draft"}
      </button>
      <button
        type="submit"
        value="publish"
        className="admin-btn admin-btn--primary"
        disabled={isSaving || !hasEventResponsibilityAck(acknowledgement)}
      >
        {isSaving ? "Publishing…" : "Publish Event"}
      </button>
    </div>
  );
}
