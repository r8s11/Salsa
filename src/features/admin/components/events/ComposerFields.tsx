import type { ComponentProps, Dispatch, RefObject, SetStateAction } from "react";
import EventForm, { CAPABILITIES } from "../../../events/components/EventForm";
import EventFlyersField from "../../../events/components/EventFlyersField";
import FlyerExtractionPanel from "../../../flyer-extraction/FlyerExtractionPanel";
import { EntityFieldAssist } from "../../../entity-matching/EntityMatchAssist";
import type { EntityMatch, EntityReview } from "../../../entity-matching/entityReview";
import type { RecordPrefill } from "../../../entity-matching/entityPrefill";
import type { ComposerEntity } from "./ComposerEntitySelect";
import ComposerEntitySelect from "./ComposerEntitySelect";
import type { AdminEventForm } from "../../model/adminEventForm";
import type { SubmitFieldErrors } from "../../../submit-event/model/validation";
import type { ExtractedEvent, FlyerExtractionStatus } from "../../../flyer-extraction/types";
import { Sparkles } from "lucide-react";

type FlyerProps = ComponentProps<typeof EventFlyersField>;
type VenueField = "location" | "address";
type HostField = "contact_website" | "contact_instagram";

/** The event details fieldset: EventForm plus venue, flyer and extraction affordances. */
export default function ComposerFields({
  form,
  handleFormChange,
  taxonomyTerms,
  fieldErrors,
  validationError,
  error,
  bannerRef,
  locked,
  review,
  linkHostOrganizer,
  hostFill,
  acceptHostValue,
  undoHostFill,
  entityValue,
  selectEntity,
  pickTypedVenue,
  venueFill,
  venuePick,
  undoVenueFill,
  acceptVenueValue,
  flyerItems,
  handleAddFlyers,
  removeFlyer,
  moveFlyer,
  retryFlyer,
  flyerScope,
  setFlyerScope,
  extractionStatus,
  handleExtractFlyer,
  flyerUrls,
  flyerUploading,
  extractionAttempts,
  extractionResult,
  extractionError,
  dismissExtractionError,
  reconciliation,
  applyExtraction,
  prefillFeedback,
  artworkRef,
}: {
  form: AdminEventForm;
  handleFormChange: (next: AdminEventForm) => void;
  taxonomyTerms: NonNullable<ComponentProps<typeof EventForm>["taxonomyTerms"]>;
  fieldErrors: SubmitFieldErrors;
  validationError: string | null;
  error: string | null | undefined;
  bannerRef: RefObject<HTMLDivElement | null>;
  locked: boolean;
  review: EntityReview;
  linkHostOrganizer: (match: EntityMatch) => void;
  hostFill: { organizerId: string; prefill: RecordPrefill<HostField> } | null;
  acceptHostValue: (field: HostField) => void;
  undoHostFill: () => void;
  entityValue: (kind: "venue", index?: number) => ComposerEntity | null;
  selectEntity: (kind: "venue", entity: ComposerEntity | null, index?: number) => void;
  pickTypedVenue: (match: EntityMatch) => void;
  venueFill: { venueId: string; prefill: RecordPrefill<VenueField> } | null;
  venuePick: { loading: boolean; error: string | null };
  undoVenueFill: () => void;
  acceptVenueValue: (field: VenueField) => void;
  flyerItems: FlyerProps["items"];
  handleAddFlyers: (files: File[]) => Promise<void> | void;
  removeFlyer: FlyerProps["onRemove"];
  moveFlyer: FlyerProps["onMove"];
  retryFlyer: FlyerProps["onRetry"];
  flyerScope: "event" | "series";
  setFlyerScope: Dispatch<SetStateAction<"event" | "series">>;
  extractionStatus: FlyerExtractionStatus;
  handleExtractFlyer: () => Promise<void>;
  flyerUrls: string[];
  flyerUploading: boolean;
  extractionAttempts: number;
  extractionResult: ExtractedEvent | null;
  extractionError: string | null;
  dismissExtractionError: () => void;
  reconciliation: { status: "idle" | "loading" | "error" };
  applyExtraction: () => void;
  prefillFeedback: { filled: string[]; skipped: string[] } | null;
  artworkRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <>
          <legend className="sr-only">Event details</legend>
          {(validationError || error) && (
            <div
              ref={bannerRef}
              tabIndex={-1}
              className="admin-banner admin-banner--error"
              role="alert"
            >
              <p>{validationError || error}</p>
            </div>
          )}
          <EventForm
            draft={form}
            onChange={handleFormChange}
            capabilities={CAPABILITIES.admin}
            taxonomyTerms={taxonomyTerms}
            errors={fieldErrors}
            renderFieldAssist={(field) =>
              field === "host" && (
                <EntityFieldAssist
                  kind="organizer"
                  text={form.host}
                  fieldId="event-host"
                  searchEnabled={review.organizer?.decision !== "existing"}
                  disabled={locked}
                  onPick={linkHostOrganizer}
                  prefill={
                    hostFill && review.organizer?.selected_id === hostFill.organizerId
                      ? hostFill.prefill
                      : null
                  }
                  onUndo={undoHostFill}
                  onAcceptKept={acceptHostValue}
                />
              )
            }
            renderVenueField={() => (
              <>
                <ComposerEntitySelect
                  kind="venue"
                  value={entityValue("venue")}
                  city={form.city}
                  disabled={locked}
                  onSelect={(entity) => selectEntity("venue", entity)}
                />
                <label>
                  Venue name
                  <input
                    id="event-location"
                    name="location"
                    value={form.location}
                    onChange={(event) =>
                      handleFormChange({ ...form, location: event.target.value })
                    }
                  />
                </label>
                <label>
                  Address
                  <input
                    id="event-address"
                    name="address"
                    value={form.address}
                    onChange={(event) => handleFormChange({ ...form, address: event.target.value })}
                  />
                </label>
                <EntityFieldAssist
                  kind="venue"
                  text={form.location}
                  fieldId="event-location"
                  searchEnabled={!form.venue_id}
                  disabled={locked}
                  onPick={(match) => void pickTypedVenue(match)}
                  prefill={
                    venueFill && form.venue_id === venueFill.venueId ? venueFill.prefill : null
                  }
                  onUndo={undoVenueFill}
                  onAcceptKept={acceptVenueValue}
                  picking={venuePick.loading}
                  pickError={venuePick.error}
                />
              </>
            )}
            renderFlyerField={() => (
              <div ref={artworkRef}>
                <EventFlyersField
                  items={flyerItems}
                  onAddFiles={(files) => void handleAddFlyers(files)}
                  onRemove={removeFlyer}
                  onMove={moveFlyer}
                  onRetry={retryFlyer}
                  disabled={locked}
                />
                {form.image_url && (
                  <fieldset className="composer-flyer-scope">
                    <legend>Is this flyer for one event or the series?</legend>
                    <label>
                      <input
                        type="radio"
                        name="flyer-scope"
                        value="event"
                        checked={flyerScope === "event"}
                        onChange={() => setFlyerScope("event")}
                      />
                      This event only
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="flyer-scope"
                        value="series"
                        checked={flyerScope === "series"}
                        disabled={!form.series_id}
                        onChange={() => setFlyerScope("series")}
                        aria-describedby="composer-flyer-scope-help"
                      />
                      Series default
                    </label>
                    <p id="composer-flyer-scope-help">
                      {form.series_id
                        ? "Series default is applied when you Save or Publish. Future events created from this series reuse the flyer; existing events keep their artwork."
                        : "Choose an Event series above to use this flyer as its default."}
                    </p>
                  </fieldset>
                )}
                {form.image_url && extractionStatus === "idle" && (
                  <>
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary"
                      onClick={() => void handleExtractFlyer()}
                      disabled={
                        locked || !flyerUrls.length || flyerUploading || extractionAttempts >= 3
                      }
                    >
                      <Sparkles size={16} aria-hidden /> Analyze flyer
                    </button>
                    {extractionAttempts >= 3 && (
                      <p className="admin-banner" role="status">
                        No analysis attempts left for this flyer. Enter the details yourself; the
                        flyer stays attached.
                      </p>
                    )}
                  </>
                )}
                {extractionStatus !== "idle" && (
                  <>
                    <FlyerExtractionPanel
                      status={extractionStatus}
                      result={extractionResult}
                      error={extractionError}
                      onRetry={() => void handleExtractFlyer()}
                      onDismiss={dismissExtractionError}
                      remainingRetries={Math.max(0, 3 - extractionAttempts)}
                      imageUrl={form.image_url}
                      entered={form}
                    />
                    {reconciliation.status === "loading" && (
                      <div className="admin-banner" role="status">
                        Checking the venue, organizer, instructors and school against existing
                        records…
                      </div>
                    )}
                    {reconciliation.status === "error" && (
                      <div className="admin-banner" role="status">
                        We couldn&apos;t check these against existing records. Review them below.
                      </div>
                    )}
                    {extractionStatus === "success" && (
                      <button
                        type="button"
                        className="admin-btn admin-btn--primary"
                        onClick={applyExtraction}
                      >
                        Use These Details
                      </button>
                    )}
                    {extractionStatus === "success" && prefillFeedback && (
                      <div className="admin-banner" role="status">
                        {prefillFeedback.filled.length > 0
                          ? "Filled " +
                            prefillFeedback.filled.join(", ").toLowerCase() +
                            " from your flyer — review below."
                          : "No details were found; continue manually."}
                        {prefillFeedback.skipped.length > 0 &&
                          " Could not determine: " +
                            prefillFeedback.skipped.join(", ").toLowerCase() +
                            "."}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          />
    </>
  );
}
