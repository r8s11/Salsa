import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import ComposerEntitySelect, { type ComposerEntity, type ComposerEntityKind } from "./ComposerEntitySelect";
import EventOrganizerPanel from "./EventOrganizerPanel";
import EntityReviewSection from "../../../entity-matching/EntityReviewSection";
import EntityLinkSummary from "../../../entity-matching/EntityLinkSummary";
import type { EntityReview } from "../../../entity-matching/entityReview";
import type { AdminEventForm } from "../../model/adminEventForm";

type EntityKind = Exclude<ComposerEntityKind, "series">;

/** People and organizations for the event: links, suggestions and the summary. */
export default function ComposerConnections({
  review,
  form,
  locked,
  setForm,
  edited,
  suggestions,
  entityValue,
  selectEntity,
  requestOrganizer,
  organizerBusy,
  organizerError,
  chooseOrganizer,
}: {
  review: EntityReview;
  form: AdminEventForm;
  locked: boolean;
  setForm: Dispatch<SetStateAction<AdminEventForm>>;
  edited: MutableRefObject<Set<keyof AdminEventForm>>;
  suggestions: boolean;
  entityValue: (kind: EntityKind, index?: number) => ComposerEntity | null;
  selectEntity: (kind: EntityKind, entity: ComposerEntity | null, index?: number) => void;
  requestOrganizer: (entity: ComposerEntity | null) => void;
  organizerBusy: boolean;
  organizerError: string | null;
  chooseOrganizer: () => void;
}) {
  return (
    <>
          <section className="composer-relationships">
            <h2>People & organizations</h2>
            <p>Link existing listings or create a missing one without leaving this event.</p>
            <div className="composer-relationships__grid">
              <div id="composer-organized-by">
                <ComposerEntitySelect
                  kind="organizer"
                  label="Organized By"
                  value={entityValue("organizer")}
                  city={form.city}
                  disabled={locked || organizerBusy}
                  onSelect={requestOrganizer}
                />
                {organizerError && (
                  <p role="alert" className="admin-field__error">
                    {organizerError}
                  </p>
                )}
              </div>
              <ComposerEntitySelect
                kind="school"
                value={entityValue("school")}
                city={form.city}
                disabled={locked}
                onSelect={(entity) => selectEntity("school", entity)}
              />
              {review.instructors.map(
                (item, index) =>
                  item.decision !== "removed" && (
                    <ComposerEntitySelect
                      key={index}
                      kind="instructor"
                      label={`Instructor ${index + 1}`}
                      value={entityValue("instructor", index)}
                      city={form.city}
                      disabled={locked}
                      onSelect={(entity) => selectEntity("instructor", entity, index)}
                    />
                  )
              )}
              {review.instructors.filter((item) => item.decision !== "removed").length < 10 && (
                <ComposerEntitySelect
                  kind="instructor"
                  label="Add instructor"
                  value={null}
                  city={form.city}
                  disabled={locked}
                  onSelect={(entity) => {
                    if (!entity) return;
                    const removed = review.instructors.findIndex(
                      (item) => item.decision === "removed"
                    );
                    selectEntity(
                      "instructor",
                      entity,
                      removed < 0 ? review.instructors.length : removed
                    );
                  }}
                />
              )}
            </div>
            <EventOrganizerPanel organizer={entityValue("organizer")} onChoose={chooseOrganizer} />
          </section>
          {suggestions && (
            <details className="composer-suggestions" open>
              <summary>Review suggested entities</summary>
              <EntityReviewSection
                review={review}
                onChange={(next) => {
                  edited.current.add("entity_review");
                  setForm((current) => ({ ...current, entity_review: next }));
                }}
                disabled={locked}
                mode="authorized"
              />
            </details>
          )}
          <EntityLinkSummary
            review={form.entity_review}
            mode="authorized"
            directVenue={form.venue_id ? form.location || "Selected venue" : null}
            typedVenue={form.location}
            onChange={(next) => {
              edited.current.add("entity_review");
              setForm((current) => ({ ...current, entity_review: next }));
            }}
            disabled={locked}
            pendingNote="Undecided items are not linked when you save, and Publish waits until each one is resolved or removed."
            emptyText="No venue, organizer, instructor or school is linked yet."
          />
    </>
  );
}
