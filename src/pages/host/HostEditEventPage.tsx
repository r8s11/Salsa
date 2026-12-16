import EventResponsibilityChecklist from "../../features/events/components/EventResponsibilityChecklist";
import {
  emptyEventResponsibilityAck,
  hasEventResponsibilityAck,
} from "../../features/events/model/eventResponsibility";
import {
  validateSubmitFormFields,
  type SubmitFieldErrors,
} from "../../features/submit-event/model/validation";
import { useState, useEffect, useMemo } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../contexts/useAuth";
import { useMyOrganizers } from "../../features/host/hooks/useMyOrganizers";
import { useMyOrganizerEvents } from "../../features/host/hooks/useMyOrganizerEvents";
import {
  updateOrganizerEvent,
  publishOrganizerEvent,
  OrganizerAccessError,
  OrganizerConflictError,
} from "../../features/host/api/organizerAccessRepo";
import { assertOrganizerAccess } from "../../features/host/api/organizerAccessRepo";
import {
  CAPABILITIES,
  draftToOrganizerUpdatePayload,
} from "../../features/events/components/EventForm";
import type { EventFormDraft } from "../../features/events/components/EventForm";
import EventForm from "../../features/events/components/EventForm";
import EventFlyersField from "../../features/events/components/EventFlyersField";
import { removeEventFlyer, uploadEventFlyers } from "../../features/events/api/eventFlyers";
import {
  eventFlyerList,
  flyerInUseElsewhere,
  flyerPayload,
} from "../../features/events/model/eventFlyers";
import {
  finalFlyerUrls,
  storedFlyerUrls,
  useHostFlyers,
} from "../../features/host/hooks/useHostFlyers";
import { validateAdminEventForm } from "../../features/admin/model/adminEventForm";
import { fromEventDateInstant } from "../../features/events/model/eventDateTime";
import { eventTypeFieldsFrom } from "../../features/events/model/eventTypeSelection";
import type { DatabaseEvent } from "../../features/events/model/types";
import { normalizeNeighborhood } from "../../features/metros/model/neighborhood";
import { normalizeSubLocation } from "../../features/metros/model/sublocation";
import AdminLoadingState from "../../features/admin/components/common/AdminLoadingState";
import HostBackLink from "../../features/host/components/HostBackLink";
import "./HostEditEventPage.css";
import { HostEditEventActions } from "../../features/host/components/HostEditEventActions";

function eventToDraft(event: DatabaseEvent): EventFormDraft {
  const { date, time } = fromEventDateInstant(event.event_date);
  return {
    title: event.title,
    description: event.description ?? "",
    ...eventTypeFieldsFrom(event),
    city: event.city,
    sublocation: normalizeSubLocation(event.city, event.sublocation) ?? "",
    neighborhood: normalizeNeighborhood(
      event.city,
      normalizeSubLocation(event.city, event.sublocation),
      event.neighborhood
    ),
    event_date: date,
    event_time: time,
    recurrence: event.recurrence === "weekly" ? "weekly" : "",
    location: event.location ?? "",
    address: event.address ?? "",
    venue_id: event.venue_id ?? "",
    price_type: event.price_type ?? "",
    price_amount: event.price_amount != null ? String(event.price_amount) : "",
    dress_code: event.dress_code ?? "",
    arrival_note: event.arrival_note ?? "",
    accessibility_note: event.accessibility_note ?? "",
    age_limit: event.age_limit ?? "",
    rsvp_link: event.rsvp_link ?? "",
    image_url: eventFlyerList(event)[0] ?? "",
    image_urls: eventFlyerList(event),
    host: event.host ?? "",
    contact_email: event.contact_email ?? "",
    contact_instagram: event.contact_instagram ?? "",
    contact_website: event.contact_website ?? "",
    submitter_name: "",
    submitter_email: "",
    dance_styles: event.dance_styles ?? [],
    taxonomy_term_ids: [],
  };
}

export default function HostEditEventPage() {
  const { user } = useAuth();
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { events, isLoading: eventsLoading, refetch } = useMyOrganizerEvents();
  const { data: organizers = [], isLoading: organizersLoading } = useMyOrganizers();

  const event = useMemo(() => events.find((e) => e.id === eventId) ?? null, [events, eventId]);

  const [form, setForm] = useState<EventFormDraft | null>(null);
  const flyers = useHostFlyers();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasWriteAccess, setHasWriteAccess] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  // Set when the publish call returned but a reread did not show the event as public.
  const [publishUnconfirmed, setPublishUnconfirmed] = useState(false);
  const [acknowledgement, setAcknowledgement] = useState(emptyEventResponsibilityAck);
  // Per-field errors, shown beside the fields they name (the same contract
  // /submit and the create page use), not only as one banner.
  const [fieldErrors, setFieldErrors] = useState<SubmitFieldErrors>({});
  const updateForm = (next: EventFormDraft) => {
    setForm(next);
    if (Object.keys(fieldErrors).length > 0) setFieldErrors(validateSubmitFormFields(next));
  };

  const accessDenied = useMemo(() => {
    if (!event) return false;
    if (!event.organizer_id) return true;
    return false;
  }, [event]);

  // Initialize form when event loads (or when navigating to a different event)
  const [prevEventId, setPrevEventId] = useState<string | null>(null);
  if (event && event.id !== prevEventId) {
    setPrevEventId(event.id);
    setForm(eventToDraft(event));
    setAcknowledgement(emptyEventResponsibilityAck());
    flyers.reset(eventFlyerList(event));
  }

  // Check write access for the event's organizer
  useEffect(() => {
    if (!event || !user || !event.organizer_id) return;

    const checkAccess = async () => {
      try {
        const membership = await assertOrganizerAccess(event.organizer_id!);
        setHasWriteAccess(membership.memberRole === "owner" || membership.memberRole === "manager");
      } catch {
        setHasWriteAccess(false);
      }
    };

    void checkAccess();
  }, [event, user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving || !form || !event) return;

    setError(null);
    const validationError = validateAdminEventForm(form);
    if (validationError) {
      setFieldErrors(validateSubmitFormFields(form));
      setError(validationError);
      return;
    }
    setFieldErrors({});

    setIsSaving(true);
    try {
      // Persist the event with the stored flyers that remain, in their chosen order.
      const kept = storedFlyerUrls(flyers.entries);
      await updateOrganizerEvent(
        event.id,
        draftToOrganizerUpdatePayload({ ...form, image_url: kept[0] ?? "", image_urls: kept }),
        // The version this editor loaded: a newer save elsewhere is a conflict.
        event.updated_at
      );

      // Removed flyers leave storage only once the update that drops them has
      // succeeded and no other event or series can still show the same object.
      const removed = eventFlyerList(event).filter(
        (url) =>
          !kept.includes(url) && !event.series_id && !flyerInUseElsewhere(url, event.id, events)
      );
      await Promise.allSettled(removed.map((url) => removeEventFlyer(url)));

      let flyerWarning: string | null = null;
      const files = flyers.entries.flatMap((entry) => (entry.file ? [entry.file] : []));
      if (files.length > 0 && user) {
        try {
          const uploaded = await uploadEventFlyers({ files, ownerId: user.id, eventId: event.id });
          const urls = uploaded.map((flyer) => flyer.url);
          try {
            await updateOrganizerEvent(
              event.id,
              flyerPayload(finalFlyerUrls(flyers.entries, urls))
            );
          } catch {
            await Promise.allSettled(urls.map((url) => removeEventFlyer(url)));
            flyerWarning =
              files.length > 1
                ? "Event saved, but we couldn't attach the new flyers. You can add them later."
                : "Event saved, but we couldn't attach the flyer. You can add it later.";
          }
        } catch {
          flyerWarning =
            files.length > 1
              ? "Event saved, but the new flyers couldn't be uploaded. You can add them later."
              : "Event saved, but the flyer couldn't be uploaded. You can add it later.";
        }
      }

      navigate(`/host/events/${event.id}`, {
        state: flyerWarning ? { flyerWarning } : undefined,
      });
    } catch (submissionError) {
      if (submissionError instanceof OrganizerConflictError) {
        // Never overwrite: keep the person's edits and tell them to reload.
        setError(submissionError.message);
      } else if (
        submissionError instanceof OrganizerAccessError ||
        (submissionError instanceof Error &&
          /permission|owner or manager|organizer access/i.test(submissionError.message))
      ) {
        setError("You don't have permission to edit this event.");
      } else {
        setError("We couldn't save your changes. Please try again.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const hasUnsavedChanges = () => {
    if (!form || !event) return false;
    if (JSON.stringify(form) !== JSON.stringify(eventToDraft(event))) return true;
    if (flyers.entries.some((entry) => entry.file)) return true;
    const kept = storedFlyerUrls(flyers.entries);
    const stored = eventFlyerList(event);
    return kept.length !== stored.length || kept.some((url, index) => url !== stored[index]);
  };

  const publish = async () => {
    if (isPublishing || isSaving || !event || event.status !== "draft") return;
    setPublishError(null);
    if (!hasEventResponsibilityAck(acknowledgement)) {
      setPublishError("Complete all three responsibility acknowledgements before publishing.");
      return;
    }
    if (hasUnsavedChanges()) {
      setPublishError("You have unsaved changes. Save your changes first, then publish.");
      return;
    }
    setIsPublishing(true);
    setPublishUnconfirmed(false);
    try {
      await publishOrganizerEvent(event.id, acknowledgement);
    } catch (publishFailure) {
      if (
        publishFailure instanceof OrganizerAccessError ||
        (publishFailure instanceof Error &&
          /permission|owner or manager|organizer access/i.test(publishFailure.message))
      ) {
        setPublishError("You don't have permission to publish this event.");
      } else if (publishFailure instanceof Error && /only a draft/i.test(publishFailure.message)) {
        setPublishError("This event is no longer a draft, so it can't be published here.");
      } else {
        setPublishError("We couldn't publish this event. It is still a draft. Please try again.");
      }
      setIsPublishing(false);
      return;
    }
    // Offer the public page only once the server shows the event as public. The
    // event page then carries the share controls; a failed reread stays explicit.
    try {
      const reread = await refetch();
      const status = reread?.data?.find((candidate) => candidate.id === event.id)?.status;
      if (status === "approved") {
        navigate(`/host/events/${event.id}`);
        return;
      }
      setPublishUnconfirmed(true);
    } catch {
      setPublishUnconfirmed(true);
    } finally {
      setIsPublishing(false);
    }
  };

  const isLoading = eventsLoading || organizersLoading;

  if (isLoading) {
    return (
      <div className="host-edit-event">
        <AdminLoadingState message="Loading event…" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="host-edit-event">
        <HostBackLink to="/host/events" tone="brand">
          My Events
        </HostBackLink>
        <article className="admin-card host-edit-event__empty">
          <h1>Event not found</h1>
          <p>
            The event you&apos;re looking for doesn&apos;t exist or you don&apos;t have access to
            it.
          </p>
          <Link to="/host/events" className="admin-btn admin-btn--primary">
            Back to My Events
          </Link>
        </article>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="host-edit-event">
        <HostBackLink to="/host/events" tone="brand">
          My Events
        </HostBackLink>
        <article className="admin-card host-edit-event__empty">
          <h1>You don&apos;t have access to edit this event</h1>
          <p>Only active Organizer owners and managers can edit events.</p>
          <Link to="/host/events" className="admin-btn admin-btn--primary">
            Back to My Events
          </Link>
        </article>
      </div>
    );
  }

  if (!hasWriteAccess) {
    return (
      <div className="host-edit-event">
        <HostBackLink to="/host/events" tone="brand">
          My Events
        </HostBackLink>
        <article className="admin-card host-edit-event__empty">
          <h1>You don&apos;t have edit access</h1>
          <p>Only active Organizer owners and managers can edit events.</p>
          <Link to="/host/events" className="admin-btn admin-btn--primary">
            Back to My Events
          </Link>
        </article>
      </div>
    );
  }

  const organizer = organizers.find((o) => o.organizerId === event.organizer_id);

  return (
    <div className="host-edit-event">
      <HostBackLink to={`/host/events/${event.id}`} tone="brand">
        Back to event
      </HostBackLink>

      <header className="host-edit-event__header">
        <h1>Edit event</h1>
        {organizer && <p className="host-edit-event__organizer-name">{organizer.organizerName}</p>}
        <p className="host-edit-event__event-title">{event.title}</p>
      </header>

      {publishUnconfirmed && (
        <div className="host-edit-event__published" role="status">
          <p>
            Publish request sent, but we couldn&apos;t confirm the event is public yet. Open the
            event to check its status before sharing.
          </p>
          <Link to={`/host/events/${event.id}`} className="admin-btn admin-btn--secondary">
            Open event
          </Link>
        </div>
      )}

      {publishError && (
        <div className="admin-banner admin-banner--error" role="alert">
          {publishError}
        </div>
      )}

      <form onSubmit={submit}>
        {error && (
          <div className="admin-banner admin-banner--error" role="alert">
            {error}
          </div>
        )}

        {organizer && (
          <section
            className="admin-card host-edit-event__organizer"
            role="group"
            aria-labelledby="host-edit-organizer-label"
          >
            <p id="host-edit-organizer-label">Organizer</p>
            <strong>{organizer.organizerName}</strong>
          </section>
        )}

        {form && (
          <EventForm
            draft={form}
            onChange={updateForm}
            capabilities={CAPABILITIES.organizerEdit}
            errors={fieldErrors}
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
        )}
        {event.status === "draft" && (
          <EventResponsibilityChecklist
            value={acknowledgement}
            onChange={setAcknowledgement}
            disabled={isSaving || isPublishing}
          />
        )}

        <HostEditEventActions
          event={event}
          publish={publish}
          isSaving={isSaving}
          isPublishing={isPublishing}
          acknowledgement={acknowledgement}
          form={form}
        />
      </form>
    </div>
  );
}
