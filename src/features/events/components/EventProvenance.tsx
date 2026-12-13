import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import type { DatabaseEvent } from "../model/types";
import { getEventProvenance } from "../model/eventProvenance";
import { eventAuthor } from "../model/eventAuthor";

function recordDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(date)
    : null;
}

export function EventProvenance({ event }: { event: DatabaseEvent }) {
  const provenance = getEventProvenance(event);
  const updated = recordDate(event.updated_at);
  const author = eventAuthor(event);

  return (
    <section className="event-page__card event-page__provenance" aria-labelledby="event-provenance-title">
      <div className="event-page__aside-label" id="event-provenance-title">Listing source</div>
      <p className="event-page__provenance-kind">{provenance.label}</p>
      <p className="event-page__provenance-note">{provenance.description}</p>

      {author && (
        <p className="event-page__provenance-author" id="event-provenance-author">
          Published by <Link to={author.href}>{author.label}</Link>
        </p>
      )}

      {provenance.publicLinks.length > 0 && (
        <ul className="event-page__provenance-links" aria-label="Public listing sources">
          {provenance.publicLinks.map((link) => (
            <li key={link.href}>
              {link.external ? (
                <a href={link.href} target="_blank" rel="noopener noreferrer">
                  {link.label} <ExternalLink size={14} aria-hidden="true" />
                </a>
              ) : (
                <Link to={link.href}>{link.label}</Link>
              )}
            </li>
          ))}
        </ul>
      )}

      <dl className="event-page__provenance-facts">
        <div>
          <dt>Record changed</dt>
          <dd>{updated ?? "Not recorded"}</dd>
        </div>
        <div>
          <dt>Independent verification date</dt>
          <dd>Not recorded</dd>
        </div>
      </dl>

      <p className="event-page__provenance-correction">
        <Link to="/help/listing-methodology#corrections-and-updates">How corrections work</Link>
        {" · "}
        <Link to="/contact">Report a correction</Link>
      </p>
      <p className="event-page__provenance-note">
        A changed record date is not a fresh check of every detail. Confirm the date, address and entry with the host.
      </p>
    </section>
  );
}
