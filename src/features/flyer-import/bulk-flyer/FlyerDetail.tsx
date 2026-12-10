import type { Ref } from "react";
import { Link } from "react-router-dom";
import { Check, ExternalLink } from "lucide-react";
import MarginMark from "../../../components/desk/MarginMark";
import EventForm from "../../../features/events/components/EventForm/EventForm";
import EntityReviewSection from "../../../features/entity-matching/EntityReviewSection";
import { CAPABILITIES, type EventFormDraft } from "../../../features/events/components/EventForm/types";
import type { EventTaxonomyTerm } from "../../../features/events/model/types";
import { rowStatus, savedEventLink, type FlyerRow } from "./model";

type FlyerDetailProps = {
  ref: Ref<HTMLElement>;
  row: FlyerRow;
  /** Shown once nothing in the batch needs review. */
  endNote: string | null;
  mode: "host" | "admin";
  saving: boolean;
  danceStyles: EventTaxonomyTerm[];
  attributes: EventTaxonomyTerm[];
  onDraftChange: (draft: EventFormDraft) => void;
  onConfirm: () => void;
  onSkip: () => void;
  onRetryAnalysis: () => void;
  onEnterManually: () => void;
  onRetrySave: () => void;
  /** The uncertain event was found in the events list, so its flyer is kept. */
  onKeepFlyer: () => void;
  /** The person confirmed no event was created, so the retained upload goes. */
  onRemoveFlyer: () => void;
};

export default function FlyerDetail({
  ref,
  row,
  endNote,
  mode,
  saving,
  danceStyles,
  attributes,
  onDraftChange,
  onConfirm,
  onSkip,
  onRetryAnalysis,
  onEnterManually,
  onRetrySave,
  onKeepFlyer,
  onRemoveFlyer,
}: FlyerDetailProps) {
  const status = rowStatus(row);
  const editable = row.state === "ready" || row.state === "save-error";
  const skippable = editable || row.state === "validation-error" || row.state === "analysis-error";
  const link = savedEventLink(mode, row);

  return (
    <section
      ref={ref}
      className="admin-card bulk-flyers__detail"
      aria-label={`Review ${row.file.name}`}
      data-state={row.state}
    >
      <figure className="bulk-flyers__evidence">
        {row.url ? (
          <img src={row.url} alt={`Flyer ${row.file.name}`} />
        ) : (
          <div className="bulk-flyers__evidence-blank">
            {row.state === "processing" ? "Uploading…" : "No preview"}
          </div>
        )}
        {row.url && (
          <figcaption>
            <a href={row.url} target="_blank" rel="noreferrer">
              Open full size
              <ExternalLink aria-hidden="true" />
            </a>
          </figcaption>
        )}
      </figure>

      <div className="bulk-flyers__work">
        <header className="bulk-flyers__detail-head">
          <div>
            <p className="bulk-flyers__file">{row.file.name}</p>
            <h2 tabIndex={-1} data-review-focus>
              {row.draft.title || "Untitled flyer"}
            </h2>
          </div>
          <p className="bulk-flyers__detail-state">
            {status.mark && <MarginMark state={status.mark} />}
            {status.label}
          </p>
        </header>

        {endNote && (
          <p className="bulk-flyers__note bulk-flyers__done" tabIndex={-1} data-review-end>
            {endNote}
          </p>
        )}

        {row.state === "processing" && (
          <p role="status" className="bulk-flyers__note">
            Reading the flyer. Its details will appear here to check.
          </p>
        )}

        {(row.state === "validation-error" || row.state === "analysis-error") && (
          <div className="bulk-flyers__note">
            <p role="alert">{row.error}</p>
            {row.state === "analysis-error" && row.url && (
              <div className="bulk-flyers__note-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  disabled={saving || row.state !== "analysis-error"}
                  onClick={onRetryAnalysis}
                >
                  Retry analysis
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  disabled={saving}
                  onClick={onEnterManually}
                >
                  Continue manually
                </button>
              </div>
            )}
          </div>
        )}

        {row.state === "skipped" && (
          <p className="bulk-flyers__note">Skipped. This flyer will not be imported.</p>
        )}

        {row.state === "created" && (
          <div className="bulk-flyers__note">
            <p>
              {row.savedAs === "publish"
                ? "Published. It is live on the calendar."
                : mode === "host"
                  ? "Saved as a draft. To publish it, open it from My Events, choose Edit Event, then Publish Event."
                  : "Saved as a draft. Publish it from the admin events list when it is ready."}
            </p>
            {link && (
              <p>
                <Link to={link.to} target="_blank" rel="noreferrer">
                  {link.label}
                  <ExternalLink aria-hidden="true" />
                </Link>
              </p>
            )}
            {row.error && <p role="alert">{row.error}</p>}
          </div>
        )}

        {row.state === "save-unknown" && (
          <div className="admin-banner admin-banner--warning bulk-flyers__save-error">
            <p role="alert">
              {row.error} Check your events list before saving it again: saving twice creates a
              duplicate.
            </p>
            <div className="bulk-flyers__note-actions">
              <Link
                className="admin-btn admin-btn--secondary"
                to={mode === "host" ? "/host/events" : "/admin/events"}
                target="_blank"
                rel="noreferrer"
              >
                Check events list
                <ExternalLink aria-hidden="true" />
              </Link>
              {row.saveIntent && (
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  disabled={saving}
                  onClick={onRetrySave}
                >
                  Not in the list: save again
                </button>
              )}
            </div>
            <p>
              This flyer is kept for now. Once you know the outcome, keep it with the event or
              remove it.
            </p>
            <div className="bulk-flyers__note-actions">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={saving}
                onClick={onKeepFlyer}
              >
                It is in the list: keep flyer
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--ghost"
                disabled={saving}
                onClick={onRemoveFlyer}
              >
                Not in the list: remove this flyer
              </button>
            </div>
          </div>
        )}

        {row.state === "retained" && (
          <div className="bulk-flyers__note">
            <p>
              You found this event in the events list after an uncertain save. Its flyer is kept
              with the event and will not be removed.
            </p>
          </div>
        )}

        {editable && (
          <>
            {row.state === "save-error" && (
              <div className="admin-banner admin-banner--error bulk-flyers__save-error">
                <p role="alert">{row.error}</p>
                {row.saveIntent && (
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    disabled={saving}
                    onClick={onRetrySave}
                  >
                    Retry save
                  </button>
                )}
              </div>
            )}
            {row.reviewWarnings.length > 0 && (
              <div className="admin-banner admin-banner--warning" role="note">
                <strong>Check these details against the flyer:</strong>
                <ul>
                  {row.reviewWarnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}
            <EventForm
              draft={row.draft}
              onChange={onDraftChange}
              capabilities={{
                ...CAPABILITIES[mode === "host" ? "organizerCreate" : "admin"],
                flyer: false,
              }}
              taxonomyTerms={
                mode === "admin" ? { danceStyles, attributes, archived: [] } : undefined
              }
            />
            {row.draft.entity_review && (
              <EntityReviewSection
                review={row.draft.entity_review}
                onChange={(entity_review) => onDraftChange({ ...row.draft, entity_review })}
                disabled={saving}
                mode={mode === "admin" ? "authorized" : "public"}
              />
            )}
          </>
        )}

        {(editable || skippable) && (
          <footer className="bulk-flyers__detail-foot">
            {editable && row.state === "ready" && row.error && (
              <p role="alert" className="bulk-flyers__confirm-error">
                {row.error}
              </p>
            )}
            {editable && (
              <button
                type="button"
                className={`admin-btn ${row.reviewed ? "admin-btn--secondary" : "admin-btn--primary"} bulk-flyers__confirm`}
                aria-pressed={row.reviewed}
                disabled={saving}
                onClick={onConfirm}
              >
                {row.reviewed && <Check aria-hidden="true" />}
                {row.reviewed ? "Details confirmed" : "Confirm details against flyer"}
              </button>
            )}
            {skippable && (
              <button
                type="button"
                className="admin-btn admin-btn--ghost bulk-flyers__skip"
                disabled={saving}
                onClick={onSkip}
              >
                Skip this flyer
              </button>
            )}
          </footer>
        )}
      </div>
    </section>
  );
}
