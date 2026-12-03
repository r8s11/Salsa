import type { ReactNode } from "react";
import { Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import Button from "../../components/ui/Button";
import type { ExtractedEvent, FlyerExtractionStatus } from "./types";
import {
  countPopulatedFields,
  formatExtractedDate,
  formatExtractedTime,
  formatInstagramHandle,
  formatTimeRange,
} from "./formatters";
import "./FlyerExtractionPanel.css";

/** What the person has already entered, so a suggestion can be checked against it. */
export type ExtractionEnteredValues = {
  event_date: string;
  event_time: string;
  location: string;
};

type ResultRow = { label: string; content: ReactNode; flag?: string };

/**
 * Date, time and venue decide where and when people show up, so with `entered`
 * they are always listed: a gap or a disagreement with the form is flagged
 * instead of disappearing. The form value always wins until the person changes it.
 */
function buildResultRows(result: ExtractedEvent, entered?: ExtractionEnteredValues): ResultRow[] {
  const rows: ResultRow[] = [];
  const missing = (label: string) =>
    rows.push({
      label,
      content: "Not found on the flyer",
      flag: `Enter the ${label.toLowerCase()} yourself.`,
    });
  if (result.title) rows.push({ label: "Title", content: result.title });
  const dateLabel = formatExtractedDate(result.date);
  if (dateLabel) {
    const kept = entered?.event_date && entered.event_date !== result.date;
    rows.push({
      label: "Date",
      content: dateLabel,
      flag: kept
        ? `Differs from your date, ${formatExtractedDate(entered.event_date) ?? entered.event_date}, which is kept.`
        : undefined,
    });
  } else if (entered) missing("Date");
  const timeLabel = formatTimeRange(result.start_time, result.end_time);
  if (timeLabel) {
    const kept =
      entered?.event_time && result.start_time && entered.event_time !== result.start_time;
    rows.push({
      label: "Time",
      content: timeLabel,
      flag: kept
        ? `Differs from your start time, ${formatExtractedTime(entered.event_time) ?? entered.event_time}, which is kept.`
        : undefined,
    });
  } else if (entered) missing("Time");
  const venue = result.venue_name ?? result.venue?.name ?? null;
  if (venue) {
    const typed = entered?.location.trim() ?? "";
    rows.push({
      label: "Venue",
      content: venue,
      flag:
        typed && typed.toLowerCase() !== venue.trim().toLowerCase()
          ? `Differs from your venue, ${typed}, which is kept.`
          : undefined,
    });
  } else if (entered) missing("Venue");
  if (result.address) rows.push({ label: "Address", content: result.address });
  if (result.city) rows.push({ label: "City", content: result.city });
  if (result.dance_styles.length > 0) {
    rows.push({ label: "Dance styles", content: result.dance_styles.join(", ") });
  }
  if (result.event_type) rows.push({ label: "Event type", content: result.event_type });
  if (result.price) rows.push({ label: "Price", content: result.price });
  if (result.organizer_name) rows.push({ label: "Organizer", content: result.organizer_name });
  const instagramLabel = formatInstagramHandle(result.instagram);
  if (instagramLabel) rows.push({ label: "Instagram", content: instagramLabel });
  if (result.website) {
    rows.push({
      label: "Website",
      content: (
        <a
          href={result.website}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open website ${result.website}`}
        >
          {result.website}
        </a>
      ),
    });
  }
  if (result.details.length > 0)
    rows.push({ label: "Details", content: result.details.join(", ") });
  return rows;
}

type FlyerExtractionPanelProps = {
  status: FlyerExtractionStatus;
  result: ExtractedEvent | null;
  error: string | null;
  onRetry: () => void;
  onDismiss: () => void;
  /** How many more extraction attempts the user may still start. */
  remainingRetries: number;
  /** The analyzed flyer, kept in view next to the suggestions. */
  imageUrl?: string;
  /** Current form values; enables missing and conflicting date/time/venue flags. */
  entered?: ExtractionEnteredValues;
};

export default function FlyerExtractionPanel({
  status,
  result,
  error,
  onRetry,
  onDismiss,
  remainingRetries,
  imageUrl,
  entered,
}: FlyerExtractionPanelProps) {
  const outOfAttempts = remainingRetries <= 0;
  if (status === "loading") {
    return (
      <div
        className="flyer-extraction-panel flyer-extraction-panel--loading"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <Loader2 className="flyer-extraction-panel__spinner" aria-hidden />
        <p className="flyer-extraction-panel__title">Analyzing your flyer…</p>
        <p className="flyer-extraction-panel__hint">
          Looking for event details, date, time, venue, pricing, and dance styles.
        </p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        className="flyer-extraction-panel flyer-extraction-panel--error error-banner"
        role="alert"
      >
        <p>{error ?? "We couldn't read this flyer."}</p>
        {outOfAttempts && (
          <p className="flyer-extraction-panel__hint">
            No analysis attempts left for this flyer. Enter the details yourself; the flyer stays
            attached.
          </p>
        )}
        <div className="flyer-extraction-panel__actions">
          <Button type="button" variant="secondary" onClick={onRetry} disabled={outOfAttempts}>
            {outOfAttempts ? "No attempts remaining" : "Try Again"}
          </Button>
          <Button type="button" variant="ghost" onClick={onDismiss}>
            Continue manually
          </Button>
        </div>
      </div>
    );
  }

  if (status === "success" && result) {
    const rows = buildResultRows(result, entered);
    const count = countPopulatedFields(result);
    const flagged = rows.filter((row) => row.flag).length;
    const fields =
      rows.length > 0 ? (
        <dl className="flyer-extraction-panel__fields">
          {rows.map((row) => (
            <div
              className="flyer-extraction-panel__field"
              key={row.label}
              data-flagged={row.flag ? "true" : undefined}
            >
              <dt>{row.label}</dt>
              <dd>
                {row.content}
                {row.flag && (
                  <span className="flyer-extraction-panel__flag">
                    <AlertTriangle size={14} aria-hidden />
                    {row.flag}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="flyer-extraction-panel__empty">
          We couldn&apos;t find any details on this flyer.
        </p>
      );
    return (
      <div className="flyer-extraction-panel flyer-extraction-panel--success">
        <div className="flyer-extraction-panel__header">
          <p className="flyer-extraction-panel__title">
            <CheckCircle2 size={16} aria-hidden /> Flyer analyzed
            <span className="flyer-extraction-panel__badge">Needs review</span>
          </p>
          {count > 0 && (
            <p className="flyer-extraction-panel__count">
              {count} {count === 1 ? "detail" : "details"} found
              {flagged > 0 && ` · ${flagged} to check`}
            </p>
          )}
        </div>
        <p className="flyer-extraction-panel__hint">
          These are suggestions read from the flyer. Check each one against the flyer; you can
          correct or skip any of them.
        </p>
        {imageUrl ? (
          <div className="flyer-extraction-panel__body">
            <figure className="flyer-extraction-panel__source">
              <img src={imageUrl} alt="Flyer being reviewed" />
              <figcaption>
                <a href={imageUrl} target="_blank" rel="noreferrer">
                  Open full size
                </a>
              </figcaption>
            </figure>
            {fields}
          </div>
        ) : (
          fields
        )}
        <div className="flyer-extraction-panel__actions">
          <Button
            type="button"
            variant="secondary"
            onClick={onRetry}
            disabled={outOfAttempts}
            title={outOfAttempts ? "No extraction attempts remaining for this flyer." : undefined}
          >
            {outOfAttempts ? "No attempts remaining" : "Try Again"}
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
