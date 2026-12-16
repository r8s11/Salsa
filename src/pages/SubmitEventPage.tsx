import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Sparkles, XCircle } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import { ADMIN_EVENT_CREATE_PATH } from "../lib/eventCreateDestination";
import { useOwnProfile } from "../features/account/hooks/useOwnProfile";
import { resolveIdentity } from "../features/account/model/account";
import EventForm, { CAPABILITIES } from "../features/events/components/EventForm";
import EventFlyersField from "../features/events/components/EventFlyersField";
import FlyerExtractionPanel from "../features/flyer-extraction/FlyerExtractionPanel";
import EntityReviewSection from "../features/entity-matching/EntityReviewSection";
import EntityLinkSummary from "../features/entity-matching/EntityLinkSummary";
import { EntityFieldAssist } from "../features/entity-matching/EntityMatchAssist";
import SuccessCard from "../features/submit-event/components/SuccessCard";
import EventResponsibilityChecklist from "../features/events/components/EventResponsibilityChecklist";
import { useSubmissionAccess } from "../features/submit-event/hooks/useSubmissionAccess";
import { useAutoPublishEligibility } from "../features/submit-event/hooks/useAutoPublishEligibility";
import { useSubmitEventForm } from "../features/submit-event/hooks/useSubmitEventForm";
import ExistingNightMatches from "../features/submit-event/components/ExistingNightMatches";
import { workspacePath } from "../features/workspaces/model";
import { checkSubmissionQuality } from "../features/admin/model/quality";
import { publishingReadiness } from "../features/admin/model/publishingReadiness";
import type { EventSubmission } from "../features/admin/model/submissions";
import { useDanceStyleOptions } from "../features/workspaces/hooks/useDanceStyleOptions";
import { useMetros } from "../features/metros/hooks/useMetros";
import type { SubmitFieldName } from "../features/submit-event/model/validation";
import FormErrorSummary from "../shared/forms/FormErrorSummary";
import Button from "../components/ui/Button";
import { useRouteMeta } from "../shared/seo/useRouteMeta";
import { ContextHelp } from "../features/help/ContextHelp";
import { fetchEntityDetail } from "../features/entities/api/entitiesRepo";
import type { PublicEntityKind } from "../features/entities/model";
import "../styles/forms.css";
import "./SubmitEventPage.css";


const FIELD_ORDER: { field: SubmitFieldName; id: string }[] = [
  { field: "title", id: "event-title" },
  { field: "event_type", id: "event-type" },
  { field: "city", id: "event-city" },
  { field: "sublocation", id: "event-sublocation" },
  { field: "neighborhood", id: "event-neighborhood" },
  { field: "description", id: "event-description" },
  { field: "dance_styles", id: "event-dance-styles" },
  { field: "event_date", id: "event-date" },
  { field: "location", id: "event-location" },
  { field: "address", id: "event-address" },
  { field: "price_amount", id: "event-price-amount" },
  { field: "rsvp_link", id: "event-rsvp-link" },
  { field: "submitter_name", id: "submitter-name" },
  { field: "submitter_email", id: "submitter-email" },
];
export default function SubmitEventPage() {
  useRouteMeta("submit");

  const { user, isAdmin, isOrganizer } = useAuth();
  // The same active style list the admin composer uses, so both forms offer
  // one vocabulary instead of the public page's fallback chips.
  const danceStyleOptions = useDanceStyleOptions();
  const { metros } = useMetros();
  const { profile } = useOwnProfile(user?.id);
  const authenticatedSubmitterName = user
    ? profile
      ? resolveIdentity(profile).name
      : (
          (user.user_metadata as Record<string, unknown> | undefined)?.full_name as
            string | undefined
        )?.trim() || "SalsaSegura member"
    : null;
  const {
    form,
    onChange,
    handleSubmit,
    isSubmitting,
    isSubmitted,
    fieldErrors,
    serverError,
    serverRecoveryHint,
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
    entityReview,
    setEntityReview,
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
    prefillWorkspaceContext,
  } = useSubmitEventForm(authenticatedSubmitterName);
  // What still blocks publication: the same quality rules as moderation,
  // read from the live draft. Recommendations are listed but never block.
  // A half-filled draft is the normal case here, so the snapshot is taken
  // field by field (draftToSubmission rejects an incomplete draft).
  const readiness = publishingReadiness(
    checkSubmissionQuality({
      submitted_data: {
        title: form.title,
        description: form.description,
        event_type: form.event_type,
        city: form.city,
        event_date: form.event_date,
        event_time: form.event_time,
        location: form.location,
        host: form.host,
        price_type: form.price_type,
        image_url: form.image_url,
        dance_styles: form.dance_styles,
      },
    } as unknown as EventSubmission)
  );
  const submissionAccess = useSubmissionAccess(Boolean(user));
  const { willPublish } = useAutoPublishEligibility(Boolean(user));
  const [pristineForm] = useState(form);
  const isDirty = JSON.stringify(form) !== JSON.stringify(pristineForm);
  // From a DJ workspace's "Post a night": a matched night opens that listing's
  // request form. The workspace and the server still check who manages it.
  const [searchParams] = useSearchParams();
  const fromDj = searchParams.get("dj");
  const fromDjId = searchParams.get("djId") ?? fromDj;
  const workspaceContext = (
    [
      ["venue", searchParams.get("venue")],
      ["school", searchParams.get("school")],
      ["instructor", searchParams.get("instructor")],
      ["dj", searchParams.get("dj")],
    ] as const
  ).find(([, slug]) => Boolean(slug));
  const prefetchedContext = useRef("");
  useEffect(() => {
    if (!workspaceContext) return;
    const [kind, slug] = workspaceContext;
    if (!slug) return;
    const key = `${kind}:${slug}`;
    if (prefetchedContext.current === key) return;
    prefetchedContext.current = key;
    let cancelled = false;
    void fetchEntityDetail(kind as PublicEntityKind, slug).then((detail) => {
      if (!cancelled && detail) prefillWorkspaceContext(kind, detail.entity);
    }).catch(() => {
      // Public prefill is optional: no workspace permission is inferred from the URL.
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceContext, prefillWorkspaceContext]);

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!isOrganizer || !isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isOrganizer, isDirty]);

  const focusForm = () => {
    const formEl = formRef.current;
    if (formEl) {
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      formEl.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
      const firstField = formEl.querySelector<HTMLElement>("input, textarea, button, [tabindex]");
      firstField?.focus();
    }
  };

  // An Admin reaching the public flow (bookmark, deep link, or a shared CTA)
  // intends to create a platform event, not file a moderated submission.
  // /submit itself stays public — this only re-routes the Admin role, and the
  // Admin create view never renders this page, so no redirect loop exists.
  if (isAdmin) return <Navigate to={ADMIN_EVENT_CREATE_PATH} replace />;

  if (isSubmitted)
    return (
      <SuccessCard
        onReset={resetSubmitted}
        trackPath={user ? (isOrganizer ? "/host/events" : "/profile") : null}
        links={submittedReview}
        outcome={publishOutcome}
      />
    );

  // Matching against listed records needs a signed-in session.
  const canLink = Boolean(user);

  return (
    <section className="submit-event">
      <div className="container">
        <header className="submit-event__header">
          {isOrganizer && <p className="submit-event__eyebrow">Host · Create Event</p>}
          <h1 className="submit-event__title">
            {isOrganizer ? "Create a new event" : "Submit an Event"}
          </h1>
          <p className="submit-event__intro">
            {user
              ? "Add the details dancers need to find and attend your event. Because you're signed in, a single event goes live on the calendar as soon as you publish it, and you can edit it afterwards. Repeating events, and events you link to listed venues or people, are reviewed first."
              : "Know about a salsa, bachata, or dance event near you? Share it with the community! All submissions are reviewed before appearing on the calendar."}
          </p>
        </header>
        {!submissionAccess.isLoading && !submissionAccess.error && (
          <ContextHelp context={{ surface: "submit", signedIn: Boolean(user), canSubmit: submissionAccess.canSubmit, isOrganizer }} />
        )}

        {submissionAccess.isLoading ? (
          <p className="submit-event__status" role="status">
            Checking whether submissions are open…
          </p>
        ) : submissionAccess.error ? (
          <div className="submit-event__banner submit-event__banner--error" role="alert">
            <p>
              <XCircle size={16} aria-hidden="true" style={{ verticalAlign: "-0.15em" }} /> Event
              submissions are currently unavailable. Please try again later.
            </p>
          </div>
        ) : !submissionAccess.canSubmit ? (
          <p className="submit-event__status">Event submissions are currently closed.</p>
        ) : (
          <div className="submit-event__flow">
            <section className="submit-flyer" aria-labelledby="submit-flyer-heading">
              <h2 id="submit-flyer-heading" className="submit-flyer__heading">
                Start with the flyer
              </h2>
              <p className="submit-flyer__subhead">
                Optional. Upload the event flyer and SalsaSegura reads the details off it, so the
                form below starts mostly filled in. Prefer to type? Skip straight to the details.
              </p>

              <EventFlyersField
                items={flyerItems}
                onAddFiles={handleFlyersAdd}
                onRemove={handleFlyerRemove}
                onMove={handleFlyerMove}
                onRetry={handleFlyerRetry}
                disabled={isSubmitting}
                label="Event flyer"
              />
              {flyerError && (
                <p className="submit-flyer__notice" role="alert">
                  {flyerError}
                </p>
              )}

              {flyerReady && extractionStatus === "idle" && (
                <div className="submit-flyer__actions">
                  {user ? (
                    <Button variant="secondary" onClick={handleExtractFlyer}>
                      <Sparkles size={16} aria-hidden /> Extract Event Details
                    </Button>
                  ) : (
                    <p className="submit-flyer__guest-note" role="note">
                      <strong>Extract details with AI</strong>
                      <Link to="/signin" target="_blank" rel="noreferrer">
                        Sign in to automatically extract event details from your flyer.
                      </Link>
                    </p>
                  )}
                </div>
              )}

              {flyerReady && extractionStatus !== "idle" && (
                <>
                  <FlyerExtractionPanel
                    status={extractionStatus}
                    result={extractionResult}
                    error={extractionError}
                    onRetry={handleExtractFlyer}
                    onDismiss={() => {
                      dismissExtractionError();
                      focusForm();
                    }}
                    remainingRetries={Math.max(0, 3 - extractionAttempts)}
                    imageUrl={flyerItems[0]?.url || undefined}
                    entered={{
                      event_date: form.event_date,
                      event_time: form.event_time,
                      location: form.location,
                    }}
                  />
                  {extractionStatus === "success" && prefillFeedback && (
                    <div className="submit-flyer__notice" role="status">
                      {prefillFeedback.filled.length > 0 ? (
                        <p>
                          Filled {prefillFeedback.filled.join(", ").toLowerCase()} from your flyer —
                          review below before submitting.
                        </p>
                      ) : (
                        <p>
                          Couldn&apos;t pull any details from this flyer — fill in the form
                          manually.
                        </p>
                      )}
                      {prefillFeedback.skipped.length > 0 && (
                        <p>
                          Couldn&apos;t determine:{" "}
                          {prefillFeedback.skipped.join(", ").toLowerCase()} — fill those in
                          manually.
                        </p>
                      )}
                    </div>
                  )}
                  {reconciliation.status === "loading" && (
                    <p className="submit-flyer__notice" role="status">
                      Checking the venue, organizer, instructors and school against existing records…
                    </p>
                  )}
                  {reconciliation.status === "error" && (
                    <p className="submit-flyer__notice" role="status">
                      We couldn&apos;t check these against existing records. Review them below.
                    </p>
                  )}
                </>
              )}

              {entityReview && flyerReady && extractionStatus !== "idle" && (
                <EntityReviewSection
                  review={entityReview}
                  onChange={setEntityReview}
                  disabled={isSubmitting}
                  mode="public"
                />
              )}
            </section>

            <form ref={formRef} onSubmit={handleSubmit} className="submit-form" noValidate>
              <div className="submit-form__card">
                <FormErrorSummary
                  id="submit-error-summary"
                  items={FIELD_ORDER.filter(({ field }) => fieldErrors[field]).map(
                    ({ field, id }) => ({
                      fieldId: id,
                      message: fieldErrors[field] as string,
                    })
                  )}
                  serverMessage={serverError}
                  serverHint={serverRecoveryHint}
                  focusKey={failedAttempt}
                />
                <p className="submit-form__required-legend">* Required</p>
                <EventForm
                  draft={form}
                  onChange={onChange}
                  capabilities={CAPABILITIES.submit}
                  addressCatalog={metros}
                  taxonomyTerms={danceStyleOptions.data ? {
                    danceStyles: danceStyleOptions.data.map((term) => ({
                      id: term.id, name: term.name, slug: term.slug,
                      category: "dance_style" as const, status: "active" as const,
                    })),
                    attributes: [],
                    archived: [],
                  } : undefined}
                  requireSubmitterContact={!user}
                  authenticatedSubmitterName={authenticatedSubmitterName}
                  errors={fieldErrors}
                  renderFieldAssist={
                    canLink
                      ? (field) =>
                          field === "location" && (
                            <EntityFieldAssist
                              kind="venue"
                              text={form.location}
                              fieldId="event-location"
                              searchEnabled={entityReview?.venue?.decision !== "existing"}
                              disabled={isSubmitting}
                              onPick={linkVenue}
                              prefill={venuePrefill}
                              onUndo={undoVenueLink}
                              onAcceptKept={acceptVenueValue}
                            />
                          )
                      : undefined
                  }
                />
                <ExistingNightMatches
                  draft={form}
                  signedIn={Boolean(user)}
                  requestHref={
                    fromDjId && user
                      ? (event) => `${workspacePath("dj", fromDjId, "requests")}?event=${encodeURIComponent(event.id)}`
                      : undefined
                  }
                />
                {canLink && (
                  <EntityLinkSummary
                    review={entityReview}
                    mode="public"
                    onChange={setEntityReview}
                    typedVenue={form.location}
                    addable
                    disabled={isSubmitting}
                    intro="Everything listed here is sent with your event. Keeping any of these sends it to a moderator first, who links listed records and checks anything new. Remove them to publish straight away."
                  />
                )}
              </div>
              {publishesNow && readiness.blocking.length > 0 && (
                <div className="submit-form__readiness" role="status" aria-live="polite">
                  <p className="submit-form__readiness-title">Before this can go live</p>
                  <ul>
                    {readiness.blocking.map((item) => (
                      <li key={item.issue}>{item.message}</li>
                    ))}
                  </ul>
                  {readiness.advisory.length > 0 && (
                    <p className="submit-form__readiness-extra">
                      Also worth adding: {readiness.advisory.map((item) => item.label).join(", ")}.
                    </p>
                  )}
                </div>
              )}
              {publishesNow && (
                <EventResponsibilityChecklist
                  value={acknowledgement}
                  onChange={setAcknowledgement}
                  disabled={isSubmitting}
                />
              )}
              <div className="submit-form__bar">
                <Button type="submit" block loading={isSubmitting} loadingLabel="Submitting...">
                  {publishesNow
                    ? "Publish event"
                    : isOrganizer && !willPublish
                      ? "Submit for review"
                      : "Submit Event"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
