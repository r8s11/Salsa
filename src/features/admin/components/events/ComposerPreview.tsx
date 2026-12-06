import { useRef } from "react";
import { useAccessibleDialog } from "../../../../shared/a11y/useAccessibleDialog";
import { eventTypeLabels } from "../../../events/model/eventTypeDisplay";
import { selectedEventTypes } from "../../../events/model/eventTypeSelection";
import { listReviewEntries } from "../../../entity-matching/entityReviewState";
import { emptyEntityReview } from "../../../entity-matching/entityReview";
import type { AdminEventForm } from "../../model/adminEventForm";

/** Read-only preview of the composer draft; nothing is published by opening it. */
export default function ComposerPreview({ form, onClose }: { form: AdminEventForm; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialog = useAccessibleDialog({ dialogRef, onDismiss: onClose });
  return (
    <div className="composer-preview-overlay" onClick={dialog.onBackdropClick}>
      <div
        className="composer-preview admin-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="composer-preview-title"
        ref={dialogRef}
        onKeyDown={dialog.onKeyDown}
        onClick={dialog.onDialogClick}
      >
        <div className="composer-preview__heading">
          <h2 id="composer-preview-title">Event preview</h2>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>
            Back to editing
          </button>
        </div>
        <p className="composer-preview__note">
          Preview of your current edits. Nothing is published by opening this preview.
        </p>
        {form.image_url && (
          <img src={form.image_url} alt={`Artwork for ${form.title || "this event"}`} />
        )}
        <h3>{form.title || "Untitled event"}</h3>
        <dl>
          <div>
            <dt>When</dt>
            <dd>
              {form.event_date || "Choose an occurrence date"}
              {form.event_time && ` · ${form.event_time}`} · America/New_York
            </dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd>
              {form.location || "Venue not specified"}
              {form.address && ` · ${form.address}`}
            </dd>
          </div>
          <div>
            <dt>Admission</dt>
            <dd>
              {form.price_type === "free"
                ? "Free"
                : form.price_type === "paid"
                  ? `$${form.price_amount}`
                  : "Not specified"}
            </dd>
          </div>
          <div>
            <dt>Type & city</dt>
            <dd>
              {eventTypeLabels(selectedEventTypes(form)).join(", ") || "Not specified"} ·{" "}
              {form.city || "Choose a city"}
            </dd>
          </div>
          {listReviewEntries(form.entity_review ?? emptyEntityReview())
            .filter(({ item }) => item.decision === "existing")
            .map(({ kind, index, item }) => (
              <div key={`${kind}-${index}`}>
                <dt>{kind}</dt>
                <dd>
                  {item.matches.find((match) => match.id === item.selected_id)?.name ??
                    item.candidate.name}
                </dd>
              </div>
            ))}
        </dl>
        <p className="composer-preview__description">{form.description || "No description yet."}</p>
        {form.rsvp_link && <p>RSVP: {form.rsvp_link}</p>}
      </div>
    </div>
  );
}
