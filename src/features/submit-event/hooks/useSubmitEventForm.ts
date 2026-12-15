import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { posthog } from "../../../shared/analytics/posthog";
import { posthogSubmissionLogger } from "../../../shared/analytics/posthogLogs";
import {
  createSubmission,
  publishOwnSubmission,
  readOwnSubmissionOutcome,
  type PublishOwnSubmissionResult,
} from "../../admin/api/submissionsRepo";
import { uploadEventFlyer, removeEventFlyer } from "../../events/api/eventFlyers";
import { MAX_FLYERS_PER_EVENT, flyerPayload } from "../../events/model/eventFlyers";
import { memberPublishEvent } from "../../events/api/eventsRepo";
import {
  emptyEventResponsibilityAck,
  hasEventResponsibilityAck,
  type EventResponsibilityAck,
} from "../../events/model/eventResponsibility";
import { useCity } from "../../../contexts/useCity";
import { useMetros } from "../../metros/hooks/useMetros";
import { useAuth } from "../../../contexts/useAuth";
import {
  buildInitialForm,
  validateSubmitFormFields,
  type SubmitFieldErrors,
} from "../model/validation";
import { publicErrorMessage, recoveryHint } from "../../../shared/forms/errorMessage";
import { clearDraft as clearStoredDraft, loadDraft, saveDraft } from "../model/draftRecovery";
import { notifySubmissionPublished, notifySubmissionReceived } from "../api/submissionNotification";
import type { EventFormDraft } from "../../events/components/EventForm";
import type { EventType } from "../../events/model/types";
import { eventTypeFields } from "../../events/model/eventTypeSelection";
import { draftToSubmission } from "../../events/components/EventForm";
import type { FlyerItem as FlyerFieldItem } from "../../events/components/EventFlyersField";
import { extractEventFromFlyer } from "../../flyer-extraction/client";
import { applyExtractionToDraft, type PrefillResult } from "../../flyer-extraction/prefill";
import type { ExtractedEvent, FlyerExtractionStatus } from "../../flyer-extraction/types";
import type { PublicEntityRef } from "../../entities/model";
import { reconcileEntities } from "../../entity-matching/entityReviewClient";
import {
  emptyEntityReview,
  extractionEntityCandidates,
  hasEntityCandidates,
  mergeEntityReview,
  type EntityCandidates,
  type EntityMatch,
  type EntityReview,
} from "../../entity-matching/entityReview";
import {
  acceptKeptValue,
  prefillFromRecord,
  undoPrefill,
  type RecordPrefill,
} from "../../entity-matching/entityPrefill";
import {
  chooseExisting,
  detachAutoVenueLink,
  enrichExtractionWithReview,
  suppressAutoVenueLink,
  listReviewEntries,
  newReviewItem,
  reviewFromCandidates,
} from "../../entity-matching/entityReviewState";

type VenueField = "location" | "address";

/** A venue the submitter picked from the listed matches under Venue Name. */
type VenueLink = {
  matchId: string;
  prefill: RecordPrefill<VenueField>;
  /** The review's venue before the pick, restored by undo. */
  previousVenue: EntityReview["venue"];
};

type ReconciliationState = {
  status: "idle" | "loading" | "success" | "error";
  error: string | null;
};

const hasReviewEntries = (review: EntityReview) => listReviewEntries(review).length > 0;

/** What one listing's prefill set, so a switch to another listing can undo it. */
type IdentityPrefill = {
  kind: "venue" | "school" | "instructor" | "dj";
  city: EventFormDraft["city"] | null;
};

/**
 * Drops the city and review entry the previous listing prefilled. Values the
 * submitter typed are kept: only what matches the prefill is removed.
 */
const dropIdentityPrefill = (draft: EventFormDraft, previous: IdentityPrefill): EventFormDraft => {
  const next = { ...draft };
  if (previous.city && next.city === previous.city) next.city = "";
  const review = next.entity_review;
  if (!review) return next;
  const cleared: EntityReview = { ...review };
  if (previous.kind === "venue" && cleared.venue?.state === "MATCHED") cleared.venue = null;
  if (previous.kind === "school" && cleared.school?.state === "MATCHED") cleared.school = null;
  if (previous.kind === "instructor") {
    cleared.instructors = cleared.instructors.filter((item) => item.state !== "MATCHED");
  }
  next.entity_review = hasReviewEntries(cleared) ? cleared : undefined;
  return next;
};

type FlyerItem = {
  id: string;
  file: File;
  /** Public storage URL; set once the upload has persisted. */
  url: string | null;
  status: NonNullable<FlyerFieldItem["status"]>;
  errorMessage: string | null;
};

/** The first item is primary; it is not ready for extraction until uploaded. */
const primaryFlyer = (items: readonly FlyerItem[]) => items[0] ?? null;

const persistedFlyerUrls = (items: readonly FlyerItem[]) =>
  items.flatMap((item) => (item.url ? [item.url] : []));

function buildSubmitDraft(city: EventFormDraft["city"]): EventFormDraft {
  return {
    ...buildInitialForm(city),
    sublocation: "",
    venue_id: "",
    image_url: "",
    image_urls: [],
    host: "",
    contact_email: "",
    contact_instagram: "",
    contact_website: "",
    taxonomy_term_ids: [],
  };
}

export function useSubmitEventForm(authenticatedSubmitterName: string | null = null) {
  const { city: defaultCity } = useCity();
  const { metros } = useMetros();
  const { user } = useAuth();
  // A draft left by a refresh or a return visit is restored, merged over the
  // current defaults, so the organizer continues instead of retyping. It is
  // only read once, at mount.
  const [restoredDraft] = useState(() => loadDraft(buildSubmitDraft(defaultCity ?? "")));
  const [form, setForm] = useState<EventFormDraft>(() => restoredDraft?.form ?? buildSubmitDraft(defaultCity ?? ""));
  const [recoveredDraftAt, setRecoveredDraftAt] = useState<number | null>(restoredDraft?.savedAt ?? null);
  // Extraction resolves asynchronously; reading `form` from a closure
  // captured when the request started would ignore anything the user typed
  // in the meantime. This ref always reflects the latest render's form, so
  // the success handler prefills against current, not stale, values.
  const formRef = useRef(form);
  const submittingRef = useRef(false);
  useEffect(() => {
    formRef.current = form;
  }, [form]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  // Keep the in-progress draft recoverable. A submitted event clears it in
  // `clearDraft` below, so a success never leaves a draft to come back to.
  useEffect(() => {
    if (!isSubmitted) saveDraft(form);
  }, [form, isSubmitted]);
  // The links exactly as submitted, for the success screen; the form resets.
  const [submittedReview, setSubmittedReview] = useState<EntityReview | null>(null);
  // Signed-in submissions only: whether it went live straight away, and why not.
  const [publishOutcome, setPublishOutcome] = useState<PublishOwnSubmissionResult | null>(null);
  // Per-field validation errors, keyed by `SubmitFieldName`.
  const [fieldErrors, setFieldErrors] = useState<SubmitFieldErrors>({});
  // Failure with no identifiable field — a rejected API call.
  const [serverError, setServerError] = useState<string | null>(null);
  // The next step for a failure (connection, permission, upload…), derived
  // from the raw error before it is turned into a message.
  const [serverRecoveryHint, setServerRecoveryHint] = useState<string | null>(null);
  // Bumped on every failed submit attempt (validation or server) so
  // `FormErrorSummary` re-focuses even when the error text is unchanged.
  const [failedAttempt, setFailedAttempt] = useState(0);
  // Signed-in members publish their own single events straight away (member
  // publication). Repeating events and events that keep links to listed
  // records still go through the reviewed submission path.
  const [acknowledgement, setAcknowledgement] = useState<EventResponsibilityAck>(
    emptyEventResponsibilityAck
  );
  // One id per post: a retry after a lost response returns the same event.
  const postRequestId = useRef(crypto.randomUUID());
  const keepsLinks = form.entity_review
    ? listReviewEntries(form.entity_review).some(({ item }) => item.decision !== "removed")
    : false;
  const publishesNow = Boolean(user) && !form.recurrence && !keepsLinks;

  // ── Flyers: persist-before-ready, ordered, up to MAX_FLYERS_PER_EVENT ──
  // Each flyer is uploaded to Supabase Storage as soon as it is chosen — an
  // item is therefore "uploaded" only once its object exists in persistent
  // storage, and submitting reuses those URLs without a second upload. The
  // first persisted flyer is the primary (`events.image_url`); the whole
  // ordered list travels as `image_urls`.
  const [flyers, setFlyers] = useState<FlyerItem[]>([]);
  // Mirrors `flyers` synchronously: upload callbacks and submit read the
  // latest list, not the one captured by the render that started them.
  const flyersRef = useRef<FlyerItem[]>([]);
  const [flyerError, setFlyerError] = useState<string | null>(null);
  // In-flight uploads, so submit never starts a second upload for an item and
  // can wait for the running ones. Each resolves to the URL or null on failure.
  const flyerUploads = useRef(new Map<string, Promise<string | null>>());

  // ── Flyer extraction (Phase 3): review-only ──
  // One extraction attempt at a time, for the currently persisted flyer.
  // `extractionGeneration` is bumped whenever the active flyer changes
  // (replace/remove) or a new extraction starts; a resolving request only
  // applies its result if its captured generation still matches, so a late
  // response for a flyer the user has already replaced or removed is
  // discarded rather than silently becoming the visible result.
  const [extractionStatus, setExtractionStatus] = useState<FlyerExtractionStatus>("idle");
  const [extractionResult, setExtractionResult] = useState<ExtractedEvent | null>(null);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  // Human labels of fields the last successful extraction filled/skipped —
  // sourced from `applyExtractionToDraft`'s `PrefillResult`, not recomputed.
  const [prefillFeedback, setPrefillFeedback] = useState<Pick<
    PrefillResult,
    "filled" | "skipped"
  > | null>(null);
  const [reconciliation, setReconciliation] = useState<ReconciliationState>({
    status: "idle",
    error: null,
  });
  const extractionGeneration = useRef(0);
  // What the last successful extraction proposed. A repeat extraction compares
  // against it to tell untouched candidates (replaced) from edited ones (kept).
  const lastCandidatesRef = useRef<EntityCandidates | null>(null);
  // What the last extraction put in each field; a repeat run reports only
  // fields that change again, so a value the person cleared stays cleared.
  const appliedRef = useRef<Partial<Record<keyof EventFormDraft, unknown>>>({});
  // Set once the person picks the city themselves; later extractions then
  // leave it alone. The draft cannot tell a typed city from the viewer default.
  const cityChosenRef = useRef(false);
  // Synchronous duplicate-click guard: React state updates don't apply
  // mid-event-handler, so two calls to handleExtractFlyer in the same tick
  // would both read `extractionStatus` as "idle" from the same render
  // closure. This ref flips immediately, before any state update or await.
  const isExtracting = useRef(false);
  // Extraction attempts are capped so a low-quality flyer cannot loop the user
  // into endless retries. The counter resets whenever the flyer identity
  // changes (replace/remove), so a new flyer gets a fresh budget.
  const MAX_EXTRACTION_ATTEMPTS = 3;
  const [extractionAttempts, setExtractionAttempts] = useState(0);

  // Drops a field's error the moment its value changes — stale "Choose an
  // event type" text must not survive the user fixing it.
  const clearFieldError = <K extends keyof EventFormDraft>(field: K) => {
    setFieldErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field as keyof SubmitFieldErrors];
      return next;
    });
  };

  const update = <K extends keyof EventFormDraft>(field: K, value: EventFormDraft[K]) => {
    if (field === "city") cityChosenRef.current = true;
    const geographyFields =
      field === "city"
        ? { sublocation: "", neighborhood: null }
        : field === "sublocation"
          ? { neighborhood: null }
          : {};
    const typeFields =
      field === "event_types"
        ? eventTypeFields((value as EventType[] | undefined) ?? [])
        : field === "event_type"
          ? eventTypeFields(value ? [value as EventType] : [])
          : {};
    setForm((previous) =>
      detachAutoVenueLink(
        previous,
        { ...previous, [field]: value, ...typeFields, ...geographyFields } as EventFormDraft
      )
    );
    clearFieldError(field === "event_types" ? "event_type" : field);
  };
  // Applies a draft produced by extraction. Unlike `onChange` it is not the
  // person choosing a city, so it must not lock the city against later extractions.
  const applyDraft = (draft: EventFormDraft, review: EntityReview) => {
    setForm((previous) => ({
      ...draft,
      ...(draft.city !== previous.city
        ? { sublocation: "", neighborhood: null }
        : draft.sublocation !== previous.sublocation
          ? { neighborhood: null }
          : {}),
      entity_review: hasReviewEntries(review) ? review : undefined,
    }));
  };
  const onChange = (draft: EventFormDraft) => {
    if (draft.city !== formRef.current.city) cityChosenRef.current = true;
    setForm((previous) => {
      const geographyFields =
        draft.city !== previous.city
          ? { sublocation: "" as const, neighborhood: null }
          : draft.sublocation !== previous.sublocation
            ? { neighborhood: null }
            : {};
      const nextDraft = { ...draft, ...geographyFields };
      setFieldErrors((previousErrors) => {
        if (Object.keys(previousErrors).length === 0) return previousErrors;
        const next = { ...previousErrors };
        let changed = false;
        for (const field of Object.keys(next) as (keyof EventFormDraft)[]) {
          if (previous[field] !== nextDraft[field]) {
            delete next[field as keyof SubmitFieldErrors];
            changed = true;
          }
        }
        return changed ? next : previousErrors;
      });
      return detachAutoVenueLink(previous, nextDraft);
    });
  };
  const setEntityReview = (review: EntityReview) => {
    setForm((previous) => ({ ...previous, entity_review: review }));
  };
  // The identity a prefill came from. Switching listings on this page must drop
  // the previous listing's city and review entry, never carry them over.
  const prefilledIdentity = useRef<{
    key: string;
    kind: "venue" | "school" | "instructor" | "dj";
    city: EventFormDraft["city"] | null;
  } | null>(null);
  const prefillWorkspaceContext = (
    kind: "venue" | "school" | "instructor" | "dj",
    entity: PublicEntityRef
  ) => {
    const key = `${kind}:${entity.id}`;
    const previous = prefilledIdentity.current;
    const city =
      entity.metro_slug ||
      (entity.city?.toLowerCase().replace(/\s+/g, "-") as EventFormDraft["city"]);
    prefilledIdentity.current = { key, kind, city: city ?? null };
    setForm((previousForm) => {
      const next =
        previous && previous.key !== key ? dropIdentityPrefill(previousForm, previous) : previousForm;
      const match = {
        id: entity.id,
        name: entity.name,
        address: entity.address ?? null,
        city: entity.city ?? null,
        state_region: entity.state_region ?? null,
        website: entity.website ?? null,
        instagram: entity.instagram ?? null,
      };
      // A copy: the previous state's review object is never mutated.
      const review: EntityReview = { ...(next.entity_review ?? emptyEntityReview()) };
      const draft = { ...next };

      if (!draft.city && city) draft.city = city;
      if (kind === "venue") {
        if (!draft.location) draft.location = entity.name;
        if (!draft.address && entity.address) draft.address = entity.address;
        if (!review.venue) {
          review.venue = chooseExisting(newReviewItem(entity.name), match);
          review.venue.state = "MATCHED";
        }
      } else if (kind === "school") {
        if (!review.school) {
          review.school = chooseExisting(newReviewItem(entity.name), match);
          review.school.state = "MATCHED";
        }
      } else if (kind === "instructor") {
        if (!review.instructors.some((item) => item.selected_id === entity.id)) {
          const item = chooseExisting(newReviewItem(entity.name), match);
          item.state = "MATCHED";
          review.instructors = [item];
        }
      }
      draft.entity_review = hasReviewEntries(review) ? review : undefined;
      return draft;
    });
  };

  // ── Linking a listed venue picked under Venue Name ──
  const [venueLink, setVenueLink] = useState<VenueLink | null>(null);
  const linkVenue = (match: EntityMatch) => {
    const current = formRef.current;
    // The venue name follows the pick; the address is filled only when empty.
    const { draft, prefill } = prefillFromRecord<EventFormDraft, VenueField>(current, match.name, [
      { field: "location", label: "Venue name", value: match.name, follows: true },
      { field: "address", label: "Address", value: match.address },
    ]);
    const venue = {
      ...chooseExisting(newReviewItem(current.location.trim() || match.name), match),
      state: "MATCHED" as const,
    };
    setForm({ ...draft, entity_review: { ...(current.entity_review ?? emptyEntityReview()), venue } });
    prefill.filled.forEach(({ field }) => clearFieldError(field));
    setVenueLink({ matchId: match.id, prefill, previousVenue: current.entity_review?.venue ?? null });
  };
  const undoVenueLink = () => {
    if (!venueLink) return;
    setForm((previous) => {
      const reverted = undoPrefill<EventFormDraft, VenueField>(previous, venueLink.prefill);
      const review = previous.entity_review;
      // Only unlink if the venue is still the one this pick linked.
      if (!review || review.venue?.selected_id !== venueLink.matchId) return reverted;
      const restored = { ...review, venue: venueLink.previousVenue };
      return { ...reverted, entity_review: hasReviewEntries(restored) ? restored : undefined };
    });
    setVenueLink(null);
  };
  const acceptVenueValue = (field: VenueField) => {
    if (!venueLink) return;
    const { draft, prefill } = acceptKeptValue<EventFormDraft, VenueField>(
      formRef.current,
      venueLink.prefill,
      field
    );
    setForm(draft);
    clearFieldError(field);
    setVenueLink({ ...venueLink, prefill });
  };
  const linkedVenue = form.entity_review?.venue;
  // The notice belongs to the pick only while that pick is still the venue link.
  const venuePrefill =
    venueLink && linkedVenue?.decision === "existing" && linkedVenue.selected_id === venueLink.matchId
      ? venueLink.prefill
      : null;

  const resetExtraction = () => {
    extractionGeneration.current += 1;
    isExtracting.current = false;
    setExtractionStatus("idle");
    setExtractionResult(null);
    setExtractionError(null);
    setPrefillFeedback(null);
    appliedRef.current = {};
    setReconciliation({ status: "idle", error: null });
    setExtractionAttempts(0);
    // The flyer these candidates came from is gone. Untouched candidates go
    // with it; anything the person edited or decided stays.
    const previous = lastCandidatesRef.current;
    setForm((draft) => {
      if (!draft.entity_review) return draft;
      const pruned = mergeEntityReview(draft.entity_review, previous, emptyEntityReview());
      return { ...draft, entity_review: hasReviewEntries(pruned) ? pruned : undefined };
    });
  };

  const commitFlyers = (next: FlyerItem[]) => {
    const previousPrimaryId = primaryFlyer(flyersRef.current)?.id;
    flyersRef.current = next;
    setFlyers(next);
    // Extraction results belong to the primary flyer; a different item
    // (added, removed, or reordered) invalidates them even if URL mocks repeat.
    if (previousPrimaryId !== primaryFlyer(next)?.id) resetExtraction();
  };
  const patchFlyer = (id: string, patch: Partial<FlyerItem>) =>
    commitFlyers(flyersRef.current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const hasFlyer = (id: string) => flyersRef.current.some((item) => item.id === id);

  const uploadFlyerItem = (item: FlyerItem): Promise<string | null> => {
    const promise = uploadEventFlyer({
      file: item.file,
      ownerId: user?.id ?? "anonymous",
      // No canonical event id yet. Authenticated paths remain owner-scoped;
      // public submissions use the policy-limited anonymous namespace.
      eventId: `submission-${crypto.randomUUID()}`,
    })
      .then((uploaded) => {
        if (!hasFlyer(item.id)) {
          // Removed while uploading: the object would be orphaned.
          void removeEventFlyer(uploaded.url).catch(() => {
            /* best-effort cleanup */
          });
          return null;
        }
        patchFlyer(item.id, { url: uploaded.url, status: "uploaded", errorMessage: null });
        return uploaded.url;
      })
      .catch((uploadErr) => {
        // The applicant can retry or continue manually — the submission is not
        // blocked by a failed upload.
        if (hasFlyer(item.id)) {
          patchFlyer(item.id, {
            status: "upload-error",
            errorMessage:
              uploadErr instanceof Error ? uploadErr.message : "We couldn't upload this flyer.",
          });
        }
        return null;
      })
      .finally(() => {
        flyerUploads.current.delete(item.id);
      });
    flyerUploads.current.set(item.id, promise);
    return promise;
  };

  const handleFlyersAdd = (files: File[]) => {
    const room = Math.max(0, MAX_FLYERS_PER_EVENT - flyersRef.current.length);
    const accepted = files.slice(0, room);
    setFlyerError(
      accepted.length < files.length
        ? `You can add up to ${MAX_FLYERS_PER_EVENT} flyers per event.`
        : null
    );
    if (accepted.length === 0) return;
    const added: FlyerItem[] = accepted.map((file) => ({
      id: crypto.randomUUID(),
      file,
      url: null,
      status: "uploading",
      errorMessage: null,
    }));
    commitFlyers([...flyersRef.current, ...added]);
    for (const item of added) void uploadFlyerItem(item);
  };

  const handleFlyerRetry = (id: string) => {
    const item = flyersRef.current.find((candidate) => candidate.id === id);
    if (!item || item.status !== "upload-error") return;
    setFlyerError(null);
    patchFlyer(id, { status: "uploading", errorMessage: null });
    void uploadFlyerItem(item);
  };

  const handleFlyerMove = (id: string, direction: "earlier" | "later") => {
    const items = [...flyersRef.current];
    const from = items.findIndex((item) => item.id === id);
    const to = direction === "earlier" ? from - 1 : from + 1;
    if (from < 0 || to < 0 || to >= items.length) return;
    [items[from], items[to]] = [items[to], items[from]];
    commitFlyers(items);
  };

  const handleFlyerRemove = async (id: string) => {
    const item = flyersRef.current.find((candidate) => candidate.id === id);
    if (!item) return;
    setFlyerError(null);
    if (!item.url) {
      // Nothing persisted yet. An upload still in flight deletes its own object
      // when it lands and finds the item gone.
      commitFlyers(flyersRef.current.filter((candidate) => candidate.id !== id));
      return;
    }
    patchFlyer(id, { status: "removing" });
    try {
      await removeEventFlyer(item.url);
      commitFlyers(flyersRef.current.filter((candidate) => candidate.id !== id));
    } catch {
      setFlyerError("We couldn't remove this flyer. Please try again.");
      if (hasFlyer(id)) patchFlyer(id, { status: "uploaded" });
    }
  };

  // Extraction reads the primary flyer only, whatever else is attached.
  const handleExtractFlyer = () => {
    const flyerUrl = primaryFlyer(flyersRef.current)?.url ?? null;
    if (!flyerUrl || isExtracting.current) return;
    if (extractionAttempts >= MAX_EXTRACTION_ATTEMPTS) return;
    setExtractionAttempts((attempt) => attempt + 1);
    isExtracting.current = true;
    const generation = ++extractionGeneration.current;
    const stale = () => extractionGeneration.current !== generation;
    setExtractionStatus("loading");
    setExtractionError(null);
    void (async () => {
      try {
        const result = await extractEventFromFlyer(flyerUrl);
        if (stale()) return;
        setExtractionResult(result);
        const candidates = extractionEntityCandidates(result);
        let incoming: EntityReview = emptyEntityReview();
        if (hasEntityCandidates(candidates)) {
          setReconciliation({ status: "loading", error: null });
          try {
            incoming = await reconcileEntities(candidates);
            if (stale()) return;
            setReconciliation({ status: "success", error: null });
          } catch (err) {
            if (stale()) return;
            // Matching is unavailable, but the people and places on the flyer
            // are still worth reviewing by hand.
            incoming = reviewFromCandidates(candidates);
            setReconciliation({
              status: "error",
              error: err instanceof Error ? err.message : "We couldn't check these against existing records.",
            });
          }
        }
        // Read the form only now, after every await, so anything typed or
        // decided while the flyer was being read is merged, not overwritten.
        const current = formRef.current;
        // A link the matcher made on its own never overrides a venue already
        // typed by hand; only an explicit choice does.
        const review = suppressAutoVenueLink(
          current.entity_review
            ? mergeEntityReview(current.entity_review, lastCandidatesRef.current, incoming)
            : incoming,
          current
        );
        lastCandidatesRef.current = candidates;
        const { draft, filled, skipped, applied } = applyExtractionToDraft(
          enrichExtractionWithReview(result, review),
          current,
          metros,
          { preserveCity: cityChosenRef.current, before: appliedRef.current }
        );
        appliedRef.current = applied;
        setExtractionStatus("success");
        applyDraft(draft, review);
        setPrefillFeedback({ filled, skipped });
      } catch (err) {
        if (stale()) return;
        setExtractionResult(null);
        setExtractionStatus("error");
        setExtractionError(err instanceof Error ? err.message : "We couldn't read this flyer.");
      } finally {
        if (!stale()) isExtracting.current = false;
      }
    })();
  };

  // "Continue manually" — leaves the flyer and its upload alone, only
  // dismisses the failed attempt so the button is available to try again.
  const dismissExtractionError = () => {
    setExtractionStatus("idle");
    setExtractionError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setServerError(null);
    setServerRecoveryHint(null);
    const validationErrors = validateSubmitFormFields(
      {
        title: form.title,
        description: form.description,
        event_type: form.event_type,
        event_types: form.event_types,
        city: form.city,
        sublocation: form.sublocation,
        event_date: form.event_date,
        event_time: form.event_time,
        location: form.location,
        address: form.address,
        price_type: form.price_type,
        price_amount: form.price_amount,
        dress_code: form.dress_code,
        arrival_note: form.arrival_note,
        accessibility_note: form.accessibility_note,
        age_limit: form.age_limit,
        rsvp_link: form.rsvp_link,
        submitter_name: form.submitter_name,
        submitter_email: form.submitter_email,
        recurrence: form.recurrence,
        dance_styles: form.dance_styles,
      },
      // Anonymous submitters have no account to reach them through, so name
      // and email become required. Matches the anon RLS policy + trigger.
      !user
    );
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setFailedAttempt((attempt) => attempt + 1);
      return;
    }
    if (publishesNow && !hasEventResponsibilityAck(acknowledgement)) {
      setServerError("Complete all three responsibility acknowledgements before publishing.");
      setFailedAttempt((attempt) => attempt + 1);
      return;
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFieldErrors({});

    // Reuse the URLs already persisted for the flyers — submit never performs
    // a second upload. If uploads are still in flight, wait for them to settle.
    if (flyerUploads.current.size > 0) {
      await Promise.allSettled([...flyerUploads.current.values()]);
    }
    const flyerUrls = persistedFlyerUrls(flyersRef.current);

    setIsSubmitting(true);
    const clearDraft = () => {
      clearStoredDraft();
      setRecoveredDraftAt(null);
      setIsSubmitted(true);
      setForm(buildSubmitDraft(defaultCity ?? ""));
      setVenueLink(null);
      flyerUploads.current.clear();
      commitFlyers([]);
      lastCandidatesRef.current = null;
      cityChosenRef.current = false;
      resetExtraction();
    };
    try {
      const submission = draftToSubmission(
        form,
        user ? { id: user.id, email: user.email ?? null, name: authenticatedSubmitterName } : null
      );
      if (publishesNow) {
        // Authorship comes from the session on the server, never the payload.
        const {
          submitter_id: _id,
          submitter_email: _email,
          submitter_name: _name,
          entity_review: _review,
          ...facts
        } = submission;
        const eventId = await memberPublishEvent(postRequestId.current, {
          ...facts,
          ...(flyerUrls.length ? flyerPayload(flyerUrls) : {}),
          publication_ack: acknowledgement,
        });
        postRequestId.current = crypto.randomUUID();
        posthog.capture("event_published", {
          event_id: eventId,
          city: form.city,
          event_type: form.event_type,
          flyer_count: flyerUrls.length,
        });
        setSubmittedReview(null);
        setPublishOutcome({ published: true, eventId, editable: true });
        setAcknowledgement(emptyEventResponsibilityAck());
        clearDraft();
        return;
      }
      const submissionId = await createSubmission(
        submission,
        // Persist the uploaded flyer URL into submitted_data so the approval
        // carry-through (deferred SQL) can copy it to events.image_url.
        flyerUrls.length ? flyerPayload(flyerUrls) : undefined
      );
      // The submission is committed. A signed-in member's submission then
      // tries to publish itself; the server decides eligibility and leaves it
      // pending when not allowed. A lost response is resolved by reading the
      // saved status, never by submitting again, and must not fall into the
      // catch below, which would discard the flyers of a submission that exists.
      let outcome: PublishOwnSubmissionResult | null = null;
      if (user) {
        try {
          outcome = await publishOwnSubmission(submissionId);
        } catch {
          outcome = await readOwnSubmissionOutcome(submissionId);
        }
      }
      // Emails are deliberately un-awaited: the row is the source of truth,
      // so a mail failure must never turn a successful submission into a
      // visible error. The Edge Function records failures in
      // event_submission_email_attempts for diagnosis, sends only the email
      // that matches the saved state, and never sends one twice.
      if (outcome?.published === true) {
        void notifySubmissionPublished(submissionId);
      } else if (outcome?.published === "unconfirmed") {
        void notifySubmissionPublished(submissionId);
        void notifySubmissionReceived(submissionId);
      } else {
        void notifySubmissionReceived(submissionId);
      }
      const logAttributes = {
        city: form.city,
        event_type: form.event_type,
        has_flyer: flyerUrls.length > 0,
        flyer_count: flyerUrls.length,
        is_authenticated: Boolean(user),
      };
      posthog.capture("event_submitted", { ...logAttributes, submission_id: submissionId });
      posthogSubmissionLogger.submitted(logAttributes);
      setSubmittedReview(submission.entity_review ?? null);
      setPublishOutcome(outcome);
      clearDraft();
    } catch (err) {
      posthogSubmissionLogger.failed({
        has_flyer: flyerUrls.length > 0,
        flyer_count: flyerUrls.length,
        is_authenticated: Boolean(user),
      });
      setServerError(
        publicErrorMessage(err, {
          fallback: "We couldn't submit your event. Please try again.",
        })
      );
      setServerRecoveryHint(recoveryHint(err));
      setFailedAttempt((attempt) => attempt + 1);
      // Clean up a flyer that was uploaded but whose submission failed, so we
      // don't leave an orphaned object. A member post keeps them: its retry
      // reuses the request id and may return an event already showing them.
      if (flyerUrls.length > 0 && !publishesNow) {
        await Promise.allSettled(flyerUrls.map((url) => removeEventFlyer(url)));
        commitFlyers(flyersRef.current.filter((item) => !item.url));
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const resetSubmitted = () => {
    setIsSubmitted(false);
    setSubmittedReview(null);
    setPublishOutcome(null);
  };

  const flyerReady = Boolean(primaryFlyer(flyers)?.url);
  const flyerItems = flyers.map((item) => ({
    id: item.id,
    url: item.url ?? "",
    status: item.status,
    errorMessage: item.errorMessage,
    sizeCaption: `${(item.file.size / (1024 * 1024)).toFixed(1)} MB`,
  }));

  return {
    form,
    update,
    onChange,
    handleSubmit,
    isSubmitting,
    isSubmitted,
    fieldErrors,
    serverError,
    serverRecoveryHint,
    // When the restored draft was written, for a "picked up where you left off" note.
    recoveredDraftAt,
    dismissRecoveredDraft: () => setRecoveredDraftAt(null),
    failedAttempt,
    resetSubmitted,
    flyerItems,
    flyerError,
    flyerReady,
    handleFlyersAdd,
    handleFlyerRetry,
    handleFlyerMove,
    handleFlyerRemove,
    extractionStatus,
    extractionResult,
    extractionError,
    extractionAttempts,
    prefillFeedback,
    reconciliation,
    entityReview: form.entity_review ?? null,
    setEntityReview,
    prefillWorkspaceContext,
    submittedReview,
    publishOutcome,
    linkVenue,
    undoVenueLink,
    acceptVenueValue,
    venuePrefill,
    handleExtractFlyer,
    dismissExtractionError,
    publishesNow,
    acknowledgement,
    setAcknowledgement,
  };
}
