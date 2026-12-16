import { Link } from "react-router-dom";
import { hasEventResponsibilityAck } from "../../events/model/eventResponsibility";
import type { DatabaseEvent } from "../../events/model/types";
import type { EventResponsibilityAck } from "../../events/model/eventResponsibility";
import type { EventFormDraft } from "../../events/components/EventForm/types";

export interface HostEditEventActionsProps {
  event: DatabaseEvent;
  publish: () => Promise<void>;
  isSaving: boolean;
  isPublishing: boolean;
  acknowledgement: EventResponsibilityAck;
  form: EventFormDraft | null;
}

export function HostEditEventActions({
  event,
  publish,
  isSaving,
  isPublishing,
  acknowledgement,
  form,
}: HostEditEventActionsProps) {
  return (
    <div className="host-edit-event__actions">
      <Link to={`/host/events/${event.id}`} className="admin-btn admin-btn--secondary">
        Cancel
      </Link>
      {event.status === "draft" && (
        <button
          type="button"
          className="admin-btn admin-btn--secondary"
          onClick={() => void publish()}
          disabled={isSaving || isPublishing || !hasEventResponsibilityAck(acknowledgement)}
        >
          {isPublishing ? "Publishing…" : "Publish Event"}
        </button>
      )}
      <button type="submit" className="admin-btn admin-btn--primary" disabled={isSaving || !form}>
        {isSaving ? "Saving…" : "Save Changes"}
      </button>
    </div>
  );
}
