import { useRef } from "react";
import { useAccessibleDialog } from "../../../../shared/a11y/useAccessibleDialog";
import { eventTypeLabels } from "../../../events/model/eventTypeDisplay";
import { selectedEventTypes } from "../../../events/model/eventTypeSelection";
import { draftFlyerUrls, resolveDraftTimeZone } from "../../../events/components/EventForm/types";
import { metroLabelFromSlug } from "../../../metros/model/metro";
import { listReviewEntries } from "../../../entity-matching/entityReviewState";
import { emptyEntityReview } from "../../../entity-matching/entityReview";
import type { EventFormDraft } from "../../../events/components/EventForm/types";
import EventDescription from "../../../events/components/EventDescription";

/** Read-only preview of a draft; nothing is published by opening it. */
export default function ComposerPreview({
  form,
  onClose,
  imageUrls,
}: {
  form: EventFormDraft;
  onClose: () => void;
  /** Ordered flyers; defaults to the draft's own image URLs. */
  imageUrls?: readonly string[];
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialog = useAccessibleDialog({ dialogRef, onDismiss: onClose });
  const flyers = (imageUrls ?? draftFlyerUrls(form)).filter(Boolean);
  const zone = resolveDraftTimeZone(form);
  const zoneLabel = zone.ok ? zone.timeZone : "Time zone unresolved";
  const practical = [
    form.dress_code ? `Dress code: ${form.dress_code}` : null,
    form.age_limit ? `Age or ID: ${form.age_limit}` : null,
    form.arrival_note ? `Arriving: ${form.arrival_note}` : null,
    form.accessibility_note ? `Accessibility: ${form.accessibility_note}` : null,
  ].filter((line): line is string => Boolean(line));
  const place = [
    form.location || "Venue not specified",
    form.address,
    metroLabelFromSlug(form.city) || null,
    form.sublocation || null,
    form.neighborhood || null,
  ].filter((line): line is string => Boolean(line));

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
        {flyers.length > 0 && (
          <div className="composer-preview__flyers">
            {flyers.map((url, index) => (
              <img
                key={`${url}-${index}`}
                src={url}
                alt={`${index === 0 ? "Primary artwork" : `Artwork ${index + 1}`} for ${form.title || "this event"}`}
              />
            ))}
          </div>
        )}
        <h3>{form.title || "Untitled event"}</h3>
        <dl>
          <div>
            <dt>When</dt>
            <dd>
              {form.event_date || "Choose an occurrence date"}
              {form.event_time && ` · ${form.event_time}`} · {zoneLabel}
              {form.recurrence === "weekly" && " · Repeats weekly"}
            </dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd>{place.join(" · ")}</dd>
          </div>
          <div>
            <dt>Admission</dt>
            <dd>
              {form.price_type === "free"
                ? "Free"
                : form.price_type === "paid"
                  ? form.price_amount
                    ? `$${form.price_amount}`
                    : "Paid"
                  : "Not specified"}
            </dd>
          </div>
          <div>
            <dt>Type &amp; city</dt>
            <dd>
              {eventTypeLabels(selectedEventTypes(form)).join(", ") || "Not specified"} ·{" "}
              {metroLabelFromSlug(form.city) || "Choose a city"}
            </dd>
          </div>
          {form.dance_styles.length > 0 && (
            <div>
              <dt>Dance styles</dt>
              <dd>{form.dance_styles.join(", ")}</dd>
            </div>
          )}
          {practical.length > 0 && (
            <div>
              <dt>Practical details</dt>
              <dd>
                {practical.map((line) => (
                  <span key={line} className="composer-preview__line">
                    {line}
                  </span>
                ))}
              </dd>
            </div>
          )}
          {form.host && (
            <div>
              <dt>Host</dt>
              <dd>{form.host}</dd>
            </div>
          )}
          {(form.contact_email || form.contact_instagram || form.contact_website) && (
            <div>
              <dt>Contact</dt>
              <dd>
                {[form.contact_email, form.contact_instagram, form.contact_website]
                  .filter(Boolean)
                  .join(" · ")}
              </dd>
            </div>
          )}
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
        {form.description ? (
          <EventDescription text={form.description} className="composer-preview__description" />
        ) : (
          <p className="composer-preview__description">No description yet.</p>
        )}
        {form.rsvp_link && <p>RSVP: {form.rsvp_link}</p>}
      </div>
    </div>
  );
}
