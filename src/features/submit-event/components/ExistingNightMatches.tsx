import { useId, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { formatTimeLabel } from "../../events/model/eventDateTime";
import type { DatabaseEvent } from "../../events/model/types";
import { useExistingNights } from "../hooks/useExistingNights";
import type { NightDraft } from "../model/existingNights";
import "./ExistingNightMatches.css";

type Props = {
  draft: NightDraft;
  signedIn: boolean;
  /** Where "request a role" goes; defaults to the night's public page. */
  requestHref?: (event: DatabaseEvent) => string;
};

const eventPath = (event: DatabaseEvent) => `/events/${event.slug || event.id}`;

/**
 * Before posting, lists public nights on the same local date and metro that
 * share the venue or title, so a performer joins the existing night instead of
 * posting a copy. It never blocks posting: a different event at the same time
 * (another room) still publishes.
 */
export default function ExistingNightMatches({ draft, signedIn, requestHref = eventPath }: Props) {
  const headingId = useId();
  const state = useExistingNights(draft);
  const lookupKey = `${draft.city}|${draft.event_date}`;
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  if (state.status === "idle") return null;
  if (state.status === "loading") {
    return (
      <p className="existing-nights__note" role="status">
        Checking the calendar for this night…
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div className="existing-nights existing-nights--error" role="alert">
        <p className="existing-nights__note">
          We couldn&apos;t check the calendar for this night, so we can&apos;t tell whether it is already listed. You
          can still post.
        </p>
        <Button variant="secondary" size="compact" onClick={state.retry}>
          Check again
        </Button>
      </div>
    );
  }
  if (state.nights.length === 0) {
    return (
      <p className="existing-nights__note" role="status">
        No public night on this date matches this title or venue.
      </p>
    );
  }
  if (dismissedKey === lookupKey) {
    return (
      <p className="existing-nights__note" role="status">
        Posting as a separate event.{" "}
        <button type="button" className="existing-nights__link" onClick={() => setDismissedKey(null)}>
          Show the similar nights again
        </button>
      </p>
    );
  }

  return (
    <section className="existing-nights" aria-labelledby={headingId}>
      <h2 id={headingId} className="existing-nights__heading">
        Is this night already listed?
      </h2>
      <p className="existing-nights__note">
        {signedIn
          ? "If you're playing or teaching at one of these, open it and request a role instead of posting a copy."
          : "If your event is one of these, it is already on the calendar. Sign in on its page to request a role."}
      </p>
      <ul className="existing-nights__list">
        {state.nights.map(({ event, time, sameVenue, similarTitle }) => (
          <li key={event.id} className="existing-nights__item">
            <p className="existing-nights__title">{event.title}</p>
            <p className="existing-nights__meta">
              {formatTimeLabel(time)}
              {event.location ? ` · ${event.location}` : ""}
            </p>
            <p className="existing-nights__why">
              {[sameVenue && "Same venue", similarTitle && "Similar name"].filter(Boolean).join(" · ")}
            </p>
            <Link className="ui-button ui-button--secondary existing-nights__open" to={requestHref(event)}>
              {signedIn ? "Open and request a role" : "Open this night"}
            </Link>
          </li>
        ))}
      </ul>
      <Button variant="ghost" onClick={() => setDismissedKey(lookupKey)}>
        This is a different event
      </Button>
    </section>
  );
}
