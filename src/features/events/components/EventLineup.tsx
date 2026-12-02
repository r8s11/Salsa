import { useId } from "react";
import { Link } from "react-router-dom";
import { useEventLineup } from "../hooks/useEventLineup";
import { CREDIT_ROLE_LABELS, eventCreditHref } from "../api/eventCreditsRepo";
import "./EventEntityLinks.css";

/**
 * Who is on this night, by role. A credit is not an acceptance: nothing here
 * says the person confirmed. Names without a listing stay plain text.
 */
export default function EventLineup({ eventId }: { eventId: string }) {
  const headingId = useId();
  const lineup = useEventLineup(eventId);
  const credits = lineup.data ?? [];
  if (!credits.length) return null;
  return (
    <section className="event-lineup" aria-labelledby={headingId}>
      <h2 id={headingId} className="event-lineup__title">
        Lineup
      </h2>
      <ul className="event-entity-links event-lineup__list">
        {credits.map((credit, index) => {
          const href = eventCreditHref(credit);
          const body = (
            <>
              <span className="event-lineup__role">{CREDIT_ROLE_LABELS[credit.role]}</span>{" "}
              <span className={href ? "event-entity-links__name" : undefined}>{credit.name}</span>
            </>
          );
          return (
            <li
              key={`${credit.role}:${credit.kind ?? "name"}:${credit.slug ?? credit.name}:${index}`}
            >
              {href ? (
                <Link to={href}>{body}</Link>
              ) : (
                <span className="event-lineup__name-only">{body}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
