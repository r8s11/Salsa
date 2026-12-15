import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { UncertainWriteError } from "../../features/events/api/uncertainWrite";
import { posthog } from "../../shared/analytics/posthog";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../contexts/useAuth";
import { useMyOrganizers } from "../../features/host/hooks/useMyOrganizers";
import { organizerEventsKey } from "../../features/host/hooks/useMyOrganizerEvents";
import { ContextHelp } from "../../features/help/ContextHelp";
import {
  createOrganizerEvent,
  OrganizerAccessError,
  updateOrganizerEvent,
} from "../../features/host/api/organizerAccessRepo";
import {
  CAPABILITIES,
  draftToOrganizerCreatePayload,
} from "../../features/events/components/EventForm";
import type { EventFormDraft } from "../../features/events/components/EventForm";
import EventForm from "../../features/events/components/EventForm";
import EventFlyersField from "../../features/events/components/EventFlyersField";
import { removeEventFlyer, uploadEventFlyers } from "../../features/events/api/eventFlyers";
import { flyerPayload } from "../../features/events/model/eventFlyers";
import { useHostFlyers } from "../../features/host/hooks/useHostFlyers";
import {
  buildEmptyAdminForm,
  validateAdminEventForm,
} from "../../features/admin/model/adminEventForm";
import {
  validateSubmitFormFields,
  type SubmitFieldErrors,
} from "../../features/submit-event/model/validation";
import { useCity } from "../../contexts/useCity";
import AdminErrorBanner from "../../features/admin/components/common/AdminErrorBanner";
import AdminLoadingState from "../../features/admin/components/common/AdminLoadingState";
import HostBackLink from "../../features/host/components/HostBackLink";
import OrganizerSelect from "../../features/host/components/OrganizerSelect";
import "./HostCreateEventPage.css";
import ComposerPreview from "../../features/admin/components/events/ComposerPreview";
import EventResponsibilityChecklist from "../../features/events/components/EventResponsibilityChecklist";
import { emptyEventResponsibilityAck, hasEventResponsibilityAck } from "../../features/events/model/eventResponsibility";
import { EntityFieldAssist } from "../../features/entity-matching/EntityMatchAssist";
import type { EntityMatch, EntityReviewItem } from "../../features/entity-matching/entityReview";
import { emptyEntityReview } from "../../features/entity-matching/entityReview";
import {
  chooseExisting,
  listReviewEntries,
  newReviewItem,
  removeItem,
} from "../../features/entity-matching/entityReviewState";
import {
  acceptKeptValue,
  prefillFromRecord,
  undoPrefill,
  type RecordPrefill,
} from "../../features/entity-matching/entityPrefill";

type VenueField = "location" | "address";
type VenueLink = {
  matchId: string;
  prefill: RecordPrefill<VenueField>;
  previousVenue: EntityReviewItem | null;
  previousVenueId: string;
};

export default function HostCreateEventPage() {
  const { user } = useAuth();
  const { city } = useCity();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    data: organizers = [],
    isLoading,
    error: organizersError,
    refetch: refetchOrganizers,
  } = useMyOrganizers();
  const manageable = organizers.filter(
    (organizer) =>
      organizer.organizerStatus === "active" &&
      (organizer.memberRole === "owner" || organizer.memberRole === "manager")
  );
  const [form, setForm] = useState<EventFormDraft>(() => buildEmptyAdminForm(city ?? ""));
  const [organizerId, setOrganizerId] = useState("");
  const flyers = useHostFlyers();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<SubmitFieldErrors>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [acknowledgement, setAcknowledgement] = useState(emptyEventResponsibilityAck);
  const [venueLink, setVenueLink] = useState<VenueLink | null>(null);
  const [venueNeedsAttention, setVenueNeedsAttention] = useState<string | null>(null);
  /**
   * One id per create attempt: a retry after a lost response reuses it, so the
   * RPC returns the event it already created instead of making a second one.
   * A confirmed save starts a fresh attempt.
   */
  const requestIdRef = useRef<string>(crypto.randomUUID());

  const selectedOrganizerId =
    organizerId || (manageable.length === 1 ? manageable[0].organizerId : "");

  const updateForm = (draft: EventFormDraft) => {
    let next = draft;
    // A typed venue name that no longer matches the linked record must drop the
    // canonical link instead of saving an event against the wrong venue.
    if (
      form.venue_id &&
      draft.venue_id === form.venue_id &&
      draft.location !== form.location
    ) {
      const review = draft.entity_review ?? emptyEntityReview();
      const cleared = {
        ...review,
        venue: review.venue ? removeItem(review.venue) : null,
      };
      next = {
        ...draft,
        venue_id: "",
        entity_review: listReviewEntries(cleared).length > 0 ? cleared : undefined,
      };
      setVenueLink(null);
      setVenueNeedsAttention(null);
    }
    setForm(next);
    if (Object.keys(fieldErrors).length > 0) setFieldErrors(validateSubmitFormFields(next));
  };

  const linkVenue = (match: EntityMatch) => {
    const current = form;
    const { draft, prefill } = prefillFromRecord<EventFormDraft, VenueField>(current, match.name, [
      { field: "location", label: "Venue name", value: match.name, follows: true },
      { field: "address", label: "Address", value: match.address },
    ]);
    const venue: EntityReviewItem = {
      ...chooseExisting(newReviewItem(current.location.trim() || match.name), match),
      state: "MATCHED",
    };
    const review = { ...(current.entity_review ?? emptyEntityReview()), venue };
    updateForm({ ...draft, venue_id: match.id, entity_review: review });
    setVenueLink({
      matchId: match.id,
      prefill,
      previousVenue: current.entity_review?.venue ?? null,
      previousVenueId: current.venue_id,
    });
    setVenueNeedsAttention(
      match.address?.trim()
        ? null
        : `${match.name} has no street address on its listing. Add it above so attendees can find the venue; a moderator can then update the venue record.`
    );
  };

  const undoVenueLink = () => {
    if (!venueLink) return;
    const reverted = undoPrefill<EventFormDraft, VenueField>(form, venueLink.prefill);
    const review = form.entity_review ?? emptyEntityReview();
    const restored = { ...review, venue: venueLink.previousVenue };
    updateForm({
      ...reverted,
      venue_id: venueLink.previousVenueId,
      entity_review: listReviewEntries(restored).length > 0 ? restored : undefined,
    });
    setVenueLink(null);
    setVenueNeedsAttention(null);
  };

  const acceptVenueValue = (field: VenueField) => {
    if (!venueLink) return;
    const { draft, prefill } = acceptKeptValue<EventFormDraft, VenueField>(
      form,
      venueLink.prefill,
      field
    );
    setForm(draft);
    setVenueLink({ ...venueLink, prefill });
  };

  const linkedVenue = form.entity_review?.venue;
  const venuePrefill =
    venueLink && linkedVenue?.decision === "existing" && linkedVenue.selected_id === venueLink.matchId
      ? venueLink.prefill
      : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const shouldPublish = submitter?.value === "publish";
    setError(null);
    if (shouldPublish && !hasEventResponsibilityAck(acknowledgement)) {
      setError("Complete all three responsibility acknowledgements before publishing.");
      return;
    }
    const validationError = validateAdminEventForm(form);
    if (validationError) {
      setFieldErrors(validateSubmitFormFields(form));
      setError(validationError);
      return;
    }
    setFieldErrors({});
    if (!selectedOrganizerId) {
      setError(
        "Choose an active organizer with owner or manager access before creating this event."
      );
      return;
    }
    if (!user) {
      setError("You must be signed in to create an event.");
      return;
    }

    setIsSaving(true);
    try {
      const eventId = await createOrganizerEvent(
        selectedOrganizerId,
        { ...draftToOrganizerCreatePayload(form), ...(shouldPublish ? { publication_ack: acknowledgement } : {}) },
        shouldPublish,
        requestIdRef.current
      );
      requestIdRef.current = crypto.randomUUID();
      const files = flyers.entries.flatMap((entry) => (entry.file ? [entry.file] : []));
      posthog.capture("host_event_created", {
        event_id: eventId,
        organizer_id: selectedOrganizerId,
        city: form.city,
        published: shouldPublish,
        has_flyer: files.length > 0,
        flyer_count: files.length,
      });
      let flyerWarning: string | null = null;
      if (files.length > 0) {
        try {
          const uploaded = await uploadEventFlyers({ files, ownerId: user.id, eventId });
          const urls = uploaded.map((flyer) => flyer.url);
          try {
            await updateOrganizerEvent(eventId, flyerPayload(urls));
          } catch {
            await Promise.allSettled(urls.map((url) => removeEventFlyer(url)));
            flyerWarning =
              files.length > 1
                ? "Event saved, but we couldn't attach the flyers. You can add them later."
                : "Event saved, but we couldn't attach the flyer. You can add it later.";
          }
        } catch {
          flyerWarning =
            files.length > 1
              ? "Event saved, but the flyers couldn't be uploaded. You can add them later."
              : "Event saved, but the flyer couldn't be uploaded. You can add it later.";
        }
      }
      await queryClient.invalidateQueries({
        queryKey: organizerEventsKey(organizers.map((organizer) => organizer.organizerId)),
        exact: true,
        refetchType: "all",
      });
      navigate(`/host/events/${eventId}`, {
        state: flyerWarning ? { flyerWarning } : undefined,
      });
    } catch (submissionError) {
      if (submissionError instanceof UncertainWriteError) {
        // Retrying is safe because this attempt keeps its request id.
        setError(
          "We couldn't confirm this save. The connection dropped, so the event may already exist — trying again will not create a second one."
        );
      } else if (
        submissionError instanceof OrganizerAccessError ||
        (submissionError instanceof Error &&
          /permission|owner or manager|organizer access/i.test(submissionError.message))
      ) {
        setError("You don't have permission to create events for this organizer.");
      } else {
        setError("We couldn't create this event. Please try again.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <AdminLoadingState message="Checking organizer access…" />;
  }

  if (organizersError) {
    return (
      <section className="host-create-event">
        <HostBackLink to="/host/events" tone="brand">
          My Events
        </HostBackLink>
        <AdminErrorBanner
          message="We couldn't check organizer access. Please try again."
          onRetry={() => void refetchOrganizers()}
        />
      </section>
    );
  }

  if (manageable.length === 0) {
    const hasMembership = organizers.length > 0;
    return (
      <section className="host-create-event">
        <HostBackLink to="/host/events" tone="brand">
          My Events
        </HostBackLink>
        <article className="admin-card host-create-event__empty">
          <p className="host-dashboard__eyebrow">Create event</p>
          <h1>{hasMembership ? "You don't have create access" : "Create an Organizer first"}</h1>
          <p>
            {hasMembership
              ? "Only active Organizer owners and managers can create events. Ask an owner to update your access."
              : "You need an approved Organizer with owner or manager access before you can create events."}
          </p>
          <ContextHelp context={{ surface: "host-events", hasOrganizerAccess: hasMembership, canCreateEvents: false }} />
          <Link to="/host/events" className="admin-btn admin-btn--primary">
            Back to My Events
          </Link>
        </article>
      </section>
    );
  }

  return (
    <section className="host-create-event">
      <HostBackLink to="/host/events" tone="brand">
        My Events
      </HostBackLink>
      <header className="host-create-event__header">
        <p className="host-dashboard__eyebrow">Create event</p>
        <h1>Create an event</h1>
        <p>Add the details dancers need to discover and attend your event.</p>
      </header>
      <ContextHelp context={{ surface: "host-events", hasOrganizerAccess: true, canCreateEvents: true }} />

      <form onSubmit={submit} noValidate>
        <section
          className="admin-card host-create-event__organizer"
          role="group"
          aria-labelledby="host-event-organizer-label"
        >
          <p id="host-event-organizer-label">Creating event for</p>
          {manageable.length === 1 ? (
            <strong>{manageable[0].organizerName}</strong>
          ) : (
            <OrganizerSelect
              id="host-event-organizer"
              ariaLabelledBy="host-event-organizer-label"
              organizers={manageable}
              value={selectedOrganizerId}
              onChange={setOrganizerId}
              placeholder="Choose an organizer"
              required
            />
          )}
        </section>

        {error && (
          <div className="admin-banner admin-banner--error" role="alert">
            {error}
          </div>
        )}
        <EventForm
          draft={form}
          onChange={updateForm}
          capabilities={CAPABILITIES.organizerCreate}
          errors={fieldErrors}
          renderFieldAssist={(field) =>
            field === "location" && (
              <>
                <EntityFieldAssist
                  kind="venue"
                  text={form.location}
                  fieldId="event-location"
                  searchEnabled={!form.venue_id}
                  disabled={isSaving}
                  onPick={linkVenue}
                  prefill={venuePrefill}
                  onUndo={undoVenueLink}
                  onAcceptKept={acceptVenueValue}
                />
                {venueNeedsAttention && (
                  <p className="event-form__hint" role="status">
                    {venueNeedsAttention}
                  </p>
                )}
              </>
            )
          }
          renderFlyerField={() => (
            <EventFlyersField
              items={flyers.items}
              onAddFiles={flyers.addFiles}
              onRemove={flyers.remove}
              onMove={flyers.move}
              disabled={isSaving}
            />
          )}
        />
        <EventResponsibilityChecklist value={acknowledgement} onChange={setAcknowledgement} disabled={isSaving} />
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
      </form>
      {previewOpen && (
        <ComposerPreview
          form={form}
          imageUrls={flyers.entries.map((entry) => entry.url).filter(Boolean)}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </section>
  );
}
