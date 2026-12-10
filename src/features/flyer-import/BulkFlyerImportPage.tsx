import EventResponsibilityChecklist from "../../features/events/components/EventResponsibilityChecklist";
import { emptyEventResponsibilityAck, hasEventResponsibilityAck } from "../../features/events/model/eventResponsibility";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, ImagePlus } from "lucide-react";
import { ContextHelp } from "../../features/help/ContextHelp";
import AdminPageHeader from "../../features/admin/components/shell/AdminPageHeader";
import FlyerIntegrityPanel from "../../features/admin/components/events/FlyerIntegrityPanel";
import { useAuth } from "../../contexts/useAuth";
import { useCity } from "../../contexts/useCity";
import { useMetros } from "../../features/metros/hooks/useMetros";
import { useMyOrganizers } from "../../features/host/hooks/useMyOrganizers";
import { createOrganizerEvent } from "../../features/host/api/organizerAccessRepo";
import { createEventAsAdmin } from "../../features/events/api/eventsRepo";
import { UncertainWriteError } from "../../features/events/api/uncertainWrite";
import {
  EVENT_FLYER_ACCEPT,
  EVENT_FLYER_LIMITS,
  removeEventFlyer,
  uploadEventFlyer,
  validateEventFlyer,
} from "../../features/events/api/eventFlyers";
import {
  buildEmptyAdminForm,
  validateAdminEventForm,
} from "../../features/admin/model/adminEventForm";
import { useActiveTaxonomyTerms } from "../../features/admin/hooks/useAdminTaxonomy";
import {
  draftToAdminPayload,
  draftToOrganizerCreatePayload,
  type EventFormDraft,
} from "../../features/events/components/EventForm/types";
import { extractEventFromFlyer } from "../../features/flyer-extraction/client";
import { applyExtractionToDraft } from "../../features/flyer-extraction/prefill";
import MarginMark from "../../components/desk/MarginMark";
import FlyerDetail from "./bulk-flyer/FlyerDetail";
import {
  needsReview,
  nextToReview,
  plural,
  rowStatus,
  savedEventLink,
  type FlyerRow,
  type SaveIntent,
} from "./bulk-flyer/model";
import { reconcileEntities } from "../../features/entity-matching/entityReviewClient";
import {
  extractionEntityCandidates,
  hasEntityCandidates,
  mergeEntityReview,
} from "../../features/entity-matching/entityReview";
import type { EntityCandidates, EntityReview } from "../../features/entity-matching/entityReview";
import {
  enrichExtractionWithReview,
  listReviewEntries,
  reviewFromCandidates,
  suppressAutoVenueLink,
  detachAutoVenueLink,
} from "../../features/entity-matching/entityReviewState";
import "../../components/desk/desk.css";
import "./BulkFlyerImportPage.css";

type Props = { mode: "host" | "admin" };
function confirmationError(draft: EventFormDraft): string | null {
  return validateAdminEventForm(draft) ?? (draft.city ? null : "Choose a city.");
}


export default function BulkFlyerImportPage({ mode }: Props) {
  const { user, isAdmin } = useAuth();
  const { city } = useCity();
  const { metros } = useMetros();
  const { data: organizers = [], isLoading, error: organizerError, refetch } = useMyOrganizers();
  const danceStyles = useActiveTaxonomyTerms("dance_style");
  const attributes = useActiveTaxonomyTerms("event_attribute");
  const queryClient = useQueryClient();
  const manageable = organizers.filter(
    (organizer) =>
      organizer.organizerStatus === "active" &&
      (organizer.memberRole === "owner" || organizer.memberRole === "manager")
  );
  const [organizerId, setOrganizerId] = useState("");
  const selectedOrganizerId =
    organizerId || (manageable.length === 1 ? manageable[0].organizerId : "");
  const [rows, setRows] = useState<FlyerRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [savingIntent, setSavingIntent] = useState<SaveIntent | null>(null);
  const saving = savingIntent !== null;
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [acknowledgement, setAcknowledgement] = useState(emptyEventResponsibilityAck);
  const detailRef = useRef<HTMLElement>(null);
  const temporaryUrls = useRef(new Set<string>());
  // Set synchronously so a second click in the same frame cannot start another save.
  const savingRef = useRef(false);
  const mounted = useRef(true);
  const previousCandidates = useRef(new Map<string, EntityCandidates>());

  const taxonomyLoading = mode === "admin" && (danceStyles.isLoading || attributes.isLoading);
  const taxonomyFailed = mode === "admin" && (!!danceStyles.error || !!attributes.error);
  const organizerMissing = mode === "host" && !selectedOrganizerId;

  let readingCount = 0;
  let toReviewCount = 0;
  let confirmedCount = 0;
  let attentionCount = 0;
  let savedCount = 0;
  for (const row of rows) {
    if (row.state === "processing") readingCount++;
    else if (row.state === "ready" && row.reviewed) confirmedCount++;
    else if (row.state === "ready") toReviewCount++;
    else if (row.state === "created") savedCount++;
    else if (row.state !== "skipped" && row.state !== "retained") attentionCount++;
  }

  useEffect(() => {
    mounted.current = true;
    const urls = temporaryUrls.current;
    return () => {
      mounted.current = false;
      for (const url of urls) void removeEventFlyer(url).catch(() => undefined);
    };
  }, []);

  const updateRow = (id: string, change: Partial<FlyerRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)));
  };

  /**
   * Moves keyboard focus to the review now on screen: the flyer's title, or the
   * end-of-batch note. The scroll is instant (overriding the page's smooth
   * scroll-behavior) because it repeats for every flyer in a batch.
   */
  const focusReview = (end: boolean) => {
    requestAnimationFrame(() => {
      const detail = detailRef.current;
      if (!detail) return;
      const target =
        (end && detail.querySelector<HTMLElement>("[data-review-end]")) ||
        detail.querySelector<HTMLElement>("[data-review-focus]");
      if (!target) return;
      target.focus({ preventScroll: true });
      const { top, bottom } = target.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight)
        detail.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };

  const analyze = async (row: FlyerRow) => {
    updateRow(row.id, { state: "processing", error: null, saveIntent: null });
    let url = row.url;
    try {
      if (!url) {
        const uploaded = await uploadEventFlyer({
          file: row.file,
          ownerId: user!.id,
          eventId: `${mode === "admin" ? "admin-draft" : "submission"}-${crypto.randomUUID()}`,
        });
        if (!mounted.current) {
          await removeEventFlyer(uploaded.url);
          return;
        }
        url = uploaded.url;
        temporaryUrls.current.add(url);
        updateRow(row.id, { url });
      }
      const extraction = await extractEventFromFlyer(url);
      if (!mounted.current) return;
      const candidates = extractionEntityCandidates(extraction);
      let incoming: EntityReview | null = null;
      let reconciliationWarning: string | null = null;
      if (hasEntityCandidates(candidates)) {
        try {
          incoming = await reconcileEntities(candidates);
        } catch {
          incoming = reviewFromCandidates(candidates);
          reconciliationWarning = "Entity lookup is unavailable. Candidates remain unresolved; review or search again before linking.";
        }
      }
      if (!mounted.current) return;
      const review = suppressAutoVenueLink(mergeEntityReview(
        row.draft.entity_review ?? null,
        previousCandidates.current.get(row.id) ?? null,
        incoming ?? reviewFromCandidates(candidates)
      ), row.draft);
      previousCandidates.current.set(row.id, candidates);
      const prefill = applyExtractionToDraft(
        enrichExtractionWithReview(extraction, review),
        { ...row.draft, image_url: url },
        metros,
        { preserveCity: row.analyzed }
      );
      prefill.draft.entity_review = listReviewEntries(review).length ? review : undefined;
      const prefilled = prefill.draft;
      const reviewWarnings = [
        ...(reconciliationWarning ? [reconciliationWarning] : []),
        ...(!extraction.title ? ["Title was not identified on the flyer; verify it."] : []),
        ...(!extraction.date ? ["Date was not identified on the flyer; verify it."] : []),
        ...(!extraction.event_type
          ? ["Event type was not identified on the flyer; choose one."]
          : []),
        ...(!extraction.venue_name ? ["Venue was not identified on the flyer; verify it."] : []),
        ...(!extraction.city
          ? ["City was not identified on the flyer; verify the selected city."]
          : prefill.skipped.includes("City")
            ? [`Could not match flyer city "${extraction.city}" to a supported city; verify the selected city.`]
            : []),
        ...prefill.skipped
          .filter((field) => field !== "City")
          .map((field) => `${field} could not be matched from the flyer; verify it.`),
      ];
      const draft =
        mode === "admin"
          ? {
              ...prefilled,
              taxonomy_term_ids: danceStyles.terms
                .filter((term) => prefilled.dance_styles.includes(term.slug))
                .map((term) => term.id),
            }
          : prefilled;
      updateRow(row.id, {
        draft,
        state: "ready",
        analyzed: true,
        reviewed: false,
        reviewWarnings,
      });
      setSelectedId((current) => current ?? row.id);
    } catch (cause) {
      if (mounted.current) {
        updateRow(row.id, {
          draft: url ? { ...row.draft, image_url: url } : row.draft,
          state: "analysis-error",
          error: cause instanceof Error ? cause.message : "Unable to analyze flyer.",
        });
      }
    }
  };

  const selectFiles = async (files: FileList | null) => {
    if (!files?.length || !user || processing || saving || taxonomyLoading || taxonomyFailed)
      return;
    setError(null);
    setSummary(null);
    setProcessing(true);
    const next: FlyerRow[] = Array.from(files, (file) => {
      const error = validateEventFlyer(file);
      return {
        id: crypto.randomUUID(),
        file,
        url: null,
        draft: buildEmptyAdminForm(city ?? ""),
        state: error ? "validation-error" : "processing",
        skippedFrom: null,
        analyzed: false,
        reviewed: false,
        reviewWarnings: [],
        error,
        saveIntent: null,
        savedAs: null,
        eventId: null,
      };
    });
    setRows((current) => [...current, ...next]);
    for (const row of next) {
      if (!mounted.current) break;
      if (row.state === "processing") await analyze(row);
    }
    setProcessing(false);
  };

  /**
   * Skip keeps the upload and the row's edits so the person can undo it while
   * the batch is open. Only the most recent skip stays undoable; saving or
   * leaving closes the path and the temporary upload is cleaned up then.
   */
  const skip = (row: FlyerRow) => {
    setRows((current) =>
      current.map((candidate) =>
        candidate.id === row.id
          ? { ...candidate, state: "skipped", skippedFrom: row.state }
          : candidate.state === "skipped"
            ? { ...candidate, skippedFrom: null }
            : candidate
      )
    );
    const next = nextToReview(rows, row.id);
    if (next) setSelectedId(next.id);
    focusReview(!next);
  };

  const undoSkip = (row: FlyerRow) => {
    if (row.state !== "skipped" || !row.skippedFrom) return;
    updateRow(row.id, { state: row.skippedFrom, skippedFrom: null });
    setSelectedId(row.id);
    focusReview(false);
  };

  const confirm = (row: FlyerRow) => {
    if (row.reviewed) {
      updateRow(row.id, { reviewed: false });
      return;
    }
    const problem = confirmationError(row.draft);
    if (problem) {
      updateRow(row.id, { error: problem });
      return;
    }
    updateRow(row.id, { reviewed: true, error: null });
    const next = nextToReview(rows, row.id);
    if (next) setSelectedId(next.id);
    focusReview(!next);
  };

  const save = async (publish: boolean, retryRow?: FlyerRow) => {
    if (savingRef.current || saving || !user || organizerMissing || taxonomyLoading || taxonomyFailed)
      return;
    // Only a failed or unconfirmed row is ever resent; a created row never is.
    if (retryRow && retryRow.state !== "save-error" && retryRow.state !== "save-unknown") return;
    setError(null);
    setSummary(null);
    if (mode === "host" && publish && !hasEventResponsibilityAck(acknowledgement)) {
      setError("Complete all three responsibility acknowledgements before publishing.");
      return;
    }
    const candidates = retryRow
      ? [retryRow]
      : rows.filter((row) => row.state === "ready" && row.reviewed);
    if (!candidates.length) {
      setError("Confirm at least one flyer before saving.");
      return;
    }
    const valid: FlyerRow[] = [];
    let needsDetails = 0;
    for (const row of candidates) {
      const problem = confirmationError(row.draft);
      if (!problem) {
        valid.push(row);
        continue;
      }
      needsDetails++;
      updateRow(row.id, { state: "ready", reviewed: false, error: problem, saveIntent: null });
      if (needsDetails === 1) setSelectedId(row.id);
    }
    const intent: SaveIntent = publish ? "publish" : "draft";
    savingRef.current = true;
    setSavingIntent(intent);
    let created = 0;
    let failed = 0;
    let unknown = 0;
    let notSent = 0;
    for (const [index, row] of valid.entries()) {
      try {
        const eventId =
          mode === "host"
            ? await createOrganizerEvent(
                selectedOrganizerId,
                { ...draftToOrganizerCreatePayload(row.draft), ...(publish ? { publication_ack: acknowledgement } : {}) },
                publish
              )
            : await createEventAsAdmin(
                draftToAdminPayload(row.draft),
                { id: user.id, email: user.email ?? null },
                publish
              );
        if (row.url) temporaryUrls.current.delete(row.url);
        updateRow(row.id, { state: "created", error: null, saveIntent: null, savedAs: intent, eventId });
        created++;
      } catch (cause) {
        if (cause instanceof UncertainWriteError) {
          // The event may exist and may use this flyer, so keep the upload, and
          // stop: the rest of the batch would meet the same lost connection.
          if (row.url) temporaryUrls.current.delete(row.url);
          unknown++;
          notSent = valid.length - index - 1;
          updateRow(row.id, { state: "save-unknown", reviewed: false, error: cause.message, saveIntent: intent });
          setSelectedId(row.id);
          break;
        }
        failed++;
        // This attempt definitely created nothing, so the upload is temporary
        // again and leaving the page removes it.
        if (row.url) temporaryUrls.current.add(row.url);
        updateRow(row.id, {
          state: "save-error",
          reviewed: false,
          error: cause instanceof Error ? cause.message : "Event could not be saved.",
          saveIntent: intent,
        });
      }
    }
    // Saving closes the batch: a skipped flyer can no longer come back, so its
    // temporary upload is removed here rather than on departure.
    for (const row of rows.filter((candidate) => candidate.state === "skipped")) {
      if (row.url) {
        void removeEventFlyer(row.url).catch(() => undefined);
        temporaryUrls.current.delete(row.url);
      }
      updateRow(row.id, { skippedFrom: null, url: null });
    }
    if (created || unknown) void queryClient.invalidateQueries({ queryKey: ["events"] });
    setSummary(
      [
        created || (!failed && !needsDetails && !unknown)
          ? publish
            ? `${created} published`
            : plural(created, "draft saved", "drafts saved")
          : null,
        failed ? `${failed} failed` : null,
        unknown ? `${unknown} not confirmed` : null,
        notSent ? `saving stopped, ${plural(notSent, "flyer", "flyers")} not sent` : null,
        needsDetails ? `${plural(needsDetails, "flyer needs", "flyers need")} details` : null,
      ]
        .filter(Boolean)
        .join(" · ") + "."
    );
    savingRef.current = false;
    setSavingIntent(null);
    if (unknown) focusReview(false);
  };

  /**
   * The uncertain event was found in the events list: the flyer now belongs to
   * it and must never be removed from here. There is no id to link to.
   */
  const keepFlyer = (row: FlyerRow) => {
    if (row.state !== "save-unknown") return;
    updateRow(row.id, { state: "retained", reviewed: false, error: null });
    focusReview(false);
  };

  /**
   * The person checked and no event was created, so this upload is a bounded
   * orphan. Removing it is safe only after that check; the row leaves the batch.
   */
  const removeFlyer = async (row: FlyerRow) => {
    if (row.state !== "save-unknown" || saving) return;
    if (row.url) {
      await removeEventFlyer(row.url).catch(() => undefined);
      temporaryUrls.current.delete(row.url);
    }
    setRows((current) => current.filter((candidate) => candidate.id !== row.id));
    setSelectedId((current) => (current === row.id ? null : current));
    focusReview(false);
  };

  const back = mode === "host" ? "/host/events" : "/admin/events";
  if (mode === "admin" && !isAdmin) return <p role="alert">Only admins can import flyers.</p>;
  if (mode === "host" && isLoading) return <p role="status">Checking organizer access…</p>;
  if (mode === "host" && organizerError)
    return (
      <div role="alert">
        Could not check organizer access.{" "}
        <button type="button" onClick={() => void refetch()}>
          Try Again
        </button>
      </div>
    );
  if (mode === "host" && !manageable.length)
    return (
      <div>
        <p>Only active organizer owners and managers can import flyers.</p>
        <ContextHelp context={{ surface: "host-events", hasOrganizerAccess: organizers.length > 0, canCreateEvents: false }} />
      </div>
    );

  const selected =
    rows.find((row) => row.id === selectedId) ??
    rows.find((row) => row.state === "ready" || row.state === "save-error") ??
    rows.find((row) => row.state !== "skipped" && row.state !== "created") ??
    rows[0];
  const uploadDisabled =
    processing || saving || !user || organizerMissing || taxonomyLoading || taxonomyFailed;
  const saveBlocked = saving || organizerMissing || taxonomyLoading || taxonomyFailed;
  const statusLine = saving
    ? savingIntent === "publish"
      ? `Publishing ${plural(confirmedCount, "event", "events")}…`
      : `Saving ${plural(confirmedCount, "draft", "drafts")}…`
    : organizerMissing
      ? "Choose an organizer before saving."
      : taxonomyLoading
        ? "Loading event tags…"
        : confirmedCount === 0
          ? readingCount
            ? `Reading ${plural(readingCount, "flyer", "flyers")}. Confirm one to save it.`
            : toReviewCount
              ? "Confirm a flyer to save it."
              : "Nothing left to save."
          : [
              `${confirmedCount} confirmed`,
              toReviewCount ? `${toReviewCount} to review` : null,
              readingCount ? `${readingCount} still reading` : null,
            ]
              .filter(Boolean)
              .join(" · ");
  const endNote =
    rows.length > 0 && confirmedCount > 0 && readingCount === 0 && !rows.some(needsReview)
      ? `All flyers are reviewed. ${plural(confirmedCount, "flyer is", "flyers are")} confirmed and ready to save or publish below.`
      : null;
  const undoableSkip = [...rows]
    .reverse()
    .find((row) => row.state === "skipped" && row.skippedFrom);
  const outcomes = rows.filter(
    (row) =>
      row.state === "created" ||
      row.state === "save-error" ||
      row.state === "save-unknown" ||
      row.state === "retained"
  );

  return (
    <div className="bulk-flyers desk">
      <AdminPageHeader
        title="Import flyers"
        description="Upload multiple event flyers, correct the extracted details, then save drafts or publish."
        actions={
          <Link to={back} className="admin-btn admin-btn--secondary">
            Back to Events
          </Link>
        }
      />
      {mode === "host" && <ContextHelp context={{ surface: "host-events", hasOrganizerAccess: true, canCreateEvents: true }} />}
      <section
        className={`admin-card bulk-flyers__intake${rows.length ? " is-compact" : ""}`}
        aria-label="Add flyers"
      >
        {mode === "host" && (
          <div className="bulk-flyers__organizer">
            <label htmlFor="bulk-organizer">Creating events for</label>
            {manageable.length === 1 ? (
              <strong>{manageable[0].organizerName}</strong>
            ) : (
              <select
                id="bulk-organizer"
                className="admin-select"
                value={selectedOrganizerId}
                onChange={(event) => setOrganizerId(event.target.value)}
                disabled={processing || saving}
              >
                <option value="">Choose an organizer</option>
                {manageable.map((organizer) => (
                  <option value={organizer.organizerId} key={organizer.organizerId}>
                    {organizer.organizerName}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        <div className="bulk-flyers__drop" data-disabled={uploadDisabled || undefined}>
          <input
            id="bulk-flyer-files"
            type="file"
            multiple
            accept={EVENT_FLYER_ACCEPT}
            aria-label="Flyer images"
            aria-describedby={rows.some((row) => row.state === "validation-error")
              ? "bulk-flyer-hint bulk-flyer-errors" : "bulk-flyer-hint"}
            disabled={uploadDisabled}
            onChange={(event) => {
              void selectFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <ImagePlus aria-hidden="true" className="bulk-flyers__drop-icon" />
          <span className="bulk-flyers__drop-title">
            {processing
              ? `Reading ${plural(readingCount, "flyer", "flyers")}…`
              : rows.length
                ? "Add more flyers"
                : "Choose flyer images"}
          </span>
          <span id="bulk-flyer-hint" className="bulk-flyers__drop-hint">
            {EVENT_FLYER_LIMITS}. Choose multiple files: one event per flyer.
            <span className="bulk-flyers__drop-pointer"> You can also drop files here.</span>
          </span>
        </div>
        {rows.some((row) => row.state === "validation-error") && (
          <ul id="bulk-flyer-errors" className="bulk-flyers__intake-alert bulk-flyers__file-errors" role="alert">
            {rows.map((row) => row.state === "validation-error" && (
              <li key={row.id}>{row.file.name}: {row.error}</li>
            ))}
          </ul>
        )}
        {taxonomyFailed && (
          <p role="alert" className="bulk-flyers__intake-alert">
            Unable to load event taxonomy. Retry after it is available.
          </p>
        )}
      </section>

      {rows.length > 0 && (
        <section className="bulk-flyers__sheet" aria-labelledby="bulk-sheet-title">
          <div className="bulk-flyers__tally">
            <h2 id="bulk-sheet-title">{plural(rows.length, "flyer", "flyers")}</h2>
            <dl aria-label="Review progress">
              <div>
                <dt>To review</dt>
                <dd>{toReviewCount + readingCount}</dd>
              </div>
              <div>
                <dt>Confirmed</dt>
                <dd>{confirmedCount}</dd>
              </div>
              <div>
                <dt>Attention</dt>
                <dd>{attentionCount}</dd>
              </div>
              <div>
                <dt>Saved</dt>
                <dd>{savedCount}</dd>
              </div>
            </dl>
          </div>
          <ul className="bulk-flyers__frames" aria-label="Flyers to review">
            {rows.map((row) => {
              const status = rowStatus(row);
              return (
                <li key={row.id} data-state={row.state}>
                  <button
                    type="button"
                    className="bulk-flyers__frame"
                    aria-current={selected?.id === row.id ? "true" : undefined}
                    aria-label={`${row.file.name}: ${status.label}`}
                    onClick={() => {
                      setSelectedId(row.id);
                      focusReview(false);
                    }}
                  >
                    <span className="bulk-flyers__frame-art">
                      {row.url ? <img src={row.url} alt="" /> : <span aria-hidden="true" />}
                    </span>
                    <span className="bulk-flyers__frame-status">
                      {status.mark && <MarginMark state={status.mark} />}
                      <span>{status.label}</span>
                    </span>
                    <span className="bulk-flyers__frame-title">
                      {row.draft.title || row.file.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {undoableSkip && (
        <div className="admin-card bulk-flyers__skip-undo" role="status">
          <p>
            {undoableSkip.file.name} skipped. Its flyer and edits stay in this batch until you
            save or leave, so an accidental skip can be undone.
          </p>
          <div className="bulk-flyers__note-actions">
            <button
              type="button"
              className="admin-btn admin-btn--secondary"
              disabled={saving}
              onClick={() => undoSkip(undoableSkip)}
            >
              Undo skip
            </button>
          </div>
        </div>
      )}

      {outcomes.length > 0 && (
        <section className="admin-card bulk-flyers__results" aria-labelledby="bulk-results-title">
          <h2 id="bulk-results-title">Save results</h2>
          <ul>
            {outcomes.map((row) => {
              const status = rowStatus(row);
              const link = savedEventLink(mode, row);
              const name = row.draft.title || row.file.name;
              return (
                <li key={row.id} data-state={row.state}>
                  <span className="bulk-flyers__result-name">
                    <strong>{name}</strong>
                    <span className="bulk-flyers__file">{row.file.name}</span>
                  </span>
                  <span className="bulk-flyers__result-state">
                    {status.mark && <MarginMark state={status.mark} />}
                    {status.label}
                  </span>
                  {link ? (
                    <Link
                      className="admin-btn admin-btn--secondary"
                      to={link.to}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${link.label}: ${name} (opens in a new tab)`}
                    >
                      {link.label}
                      <ExternalLink aria-hidden="true" />
                    </Link>
                  ) : row.state === "retained" ? (
                    <span className="bulk-flyers__file">Flyer kept</span>
                  ) : (
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary"
                      aria-label={`Review ${row.file.name}`}
                      onClick={() => {
                        setSelectedId(row.id);
                        focusReview(false);
                      }}
                    >
                      Review
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {selected && (
        <FlyerDetail
          key={selected.id}
          ref={detailRef}
          row={selected}
          endNote={endNote}
          mode={mode}
          saving={saving}
          danceStyles={danceStyles.terms}
          attributes={attributes.terms}
          onDraftChange={(draft) =>
            updateRow(selected.id, {
              draft: detachAutoVenueLink(selected.draft, draft),
              state: "ready",
              reviewed: false,
              error: null,
              saveIntent: null,
            })
          }
          onConfirm={() => confirm(selected)}
          onSkip={() => skip(selected)}
          onRetryAnalysis={() => void analyze(selected)}
          onEnterManually={() =>
            updateRow(selected.id, {
              state: "ready",
              error: null,
              reviewed: false,
              reviewWarnings: ["Analysis failed; enter or verify event details manually."],
            })
          }
          onRetrySave={() => {
            if (selected.saveIntent) void save(selected.saveIntent === "publish", selected);
          }}
          onKeepFlyer={() => keepFlyer(selected)}
          onRemoveFlyer={() => void removeFlyer(selected)}
        />
      )}
      {mode === "host" && rows.length > 0 && <EventResponsibilityChecklist value={acknowledgement} onChange={setAcknowledgement} disabled={saving} />}
      {mode === "admin" && confirmedCount > 0 && (
        <FlyerIntegrityPanel
          revision={rows}
          confirmedCount={confirmedCount}
          getFlyers={() => rows.filter((row) => row.state === "ready" && row.reviewed && !confirmationError(row.draft))}
        />
      )}

      {rows.length > 0 && (
        <div className="bulk-flyers__bar" role="region" aria-label="Save confirmed flyers">
          <div className="bulk-flyers__bar-message">
            {error && <p role="alert">{error}</p>}
            <p role="status">{error ? "" : (summary ?? statusLine)}</p>
          </div>
          <div className="bulk-flyers__bar-actions">
            <button
              type="button"
              className="admin-btn admin-btn--secondary"
              disabled={saveBlocked || confirmedCount === 0}
              onClick={() => void save(false)}
            >
              {savingIntent === "draft"
                ? "Saving…"
                : confirmedCount
                  ? `Save ${confirmedCount} as ${confirmedCount === 1 ? "draft" : "drafts"}`
                  : "Save as drafts"}
            </button>
            <button
              type="button"
              className="admin-btn admin-btn--primary"
              disabled={saveBlocked || confirmedCount === 0 || (mode === "host" && !hasEventResponsibilityAck(acknowledgement))}
              onClick={() => void save(true)}
            >
              {savingIntent === "publish"
                ? "Publishing…"
                : confirmedCount
                  ? `Publish ${plural(confirmedCount, "event", "events")}`
                  : "Publish"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

