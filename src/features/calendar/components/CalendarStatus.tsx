import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";

interface Props {
  loading: boolean;
  /** The last load failed and there is nothing to show; holds through a retry. */
  loadFailed: boolean;
  retrying: boolean;
  isEmpty: boolean;
  hasNoMatches: boolean;
  /** Selected metro's name, or null when no metro is chosen. */
  cityLabel: string | null;
  onRetry: () => void;
  onClearFilter: () => void;
  /** What is narrowing the feed, e.g. "tonight · Free · salsa"; empty when nothing is. */
  activeFilters?: string[];
  /** One reversible action per active filter, each labeled with exactly what it undoes. */
  onRemoveFilters?: { label: string; remove: () => void }[];
  /** Cities with upcoming events, offered when the chosen city has none. */
  otherCities?: { slug: string; name: string }[];
  onChooseCity?: (slug: string) => void;
}

export default function CalendarStatus({
  loading,
  loadFailed,
  retrying,
  isEmpty,
  hasNoMatches,
  cityLabel,
  onRetry,
  onClearFilter,
  activeFilters = [],
  onRemoveFilters = [],
  otherCities = [],
  onChooseCity,
}: Props) {
  // Retry disables its button while the request runs, which drops keyboard
  // focus to <body>. When the retry settles and the failure is still showing,
  // hand focus back so a keyboard user can try again from where they were.
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const retryPending = useRef(false);
  useEffect(() => {
    if (retrying || !retryPending.current) return;
    retryPending.current = false;
    retryButtonRef.current?.focus();
  }, [retrying]);

  if (loadFailed) {
    return (
      <div className="calendar-status calendar-error" role="alert">
        <p>
          {cityLabel
            ? `We couldn't load ${cityLabel}'s listings.`
            : "We couldn't load the listings."}{" "}
          The events didn&apos;t come through this time.
        </p>
        <Button
          ref={retryButtonRef}
          variant="secondary"
          loading={retrying}
          loadingLabel="Trying again…"
          onClick={() => {
            retryPending.current = true;
            onRetry();
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="calendar-status" role="status">
        Loading events…
        <Link className="calendar-first-night-link" to="/help/dancers#your-first-night">
          New to salsa or bachata? Read the first-night guide
        </Link>
      </div>
    );
  }

  if (isEmpty) {
    // "No events" and "events not loaded" must look different: a chosen city
    // with no inventory offers other cities instead of an empty page.
    return (
      <div className="calendar-status" role="status">
        <p>
          {cityLabel
            ? `No upcoming events in ${cityLabel} yet.`
            : "Choose a city to see its dance calendar."}
        </p>
        {cityLabel && otherCities.length > 0 && onChooseCity && (
          <div className="calendar-status__actions">
            <span>Try another city:</span>
            {otherCities.map((city) => (
              <button key={city.slug} onClick={() => onChooseCity(city.slug)}>
                {city.name}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (hasNoMatches) {
    // Each change is named and reversible: one button per active filter, plus
    // the all-at-once reset. The query itself is never silently rewritten.
    return (
      <div className="calendar-status" role="status">
        <p>No events match this filter.</p>
        {activeFilters.length > 0 && <p>Narrowing: {activeFilters.join(" · ")}.</p>}
        <div className="calendar-status__actions">
          {onRemoveFilters.map((action) => (
            <button key={action.label} onClick={action.remove}>
              Remove {action.label}
            </button>
          ))}
          <button onClick={onClearFilter}>Show all events</button>
        </div>
      </div>
    );
  }

  return null;
}
