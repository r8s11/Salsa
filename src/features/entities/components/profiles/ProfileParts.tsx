import { Link } from "react-router-dom";
import { eventDateParts, eventSummaryTimeZone, formatEventDate } from "../../model/format";
import { ENTITY_LABELS, entityHref, type EventSummary, type PublicEntityRef } from "../../model";
import { ProfileNight } from "./ProfileShell";

export const PAST_LIMIT = 6;

export function NightRow({ event }: { event: EventSummary }) {
  const zone = eventSummaryTimeZone(event);
  const parts = eventDateParts(event.event_date, zone);
  return (
    <ProfileNight
      to={entityHref({ kind: "event", slug: event.slug })}
      day={parts?.day}
      month={parts?.month}
      title={event.title}
      meta={`${parts ? `${parts.weekday} · ${parts.time}` : formatEventDate(event.event_date, zone)}${event.location ? ` · ${event.location}` : ""}`}
    />
  );
}

/** Related items grouped by kind; dance styles are chips, as on the school page. */
export function RelatedGroups({ related }: { related: PublicEntityRef[] }) {
  const kinds = [...new Set(related.map((item) => item.kind))];
  return (
    <>
      {kinds.map((kind) => {
        const items = related.filter((item) => item.kind === kind);
        return (
          <section key={kind} aria-label={ENTITY_LABELS[kind]}>
            <h3>{ENTITY_LABELS[kind]}</h3>
            {kind === "style" ? (
              <ul className="profile__styles">
                {items.map((item) => <li key={item.id}><Link className="style-chip" to={entityHref(item)}>{item.name}</Link></li>)}
              </ul>
            ) : (
              <ul className="profile__places">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link className="profile__place" to={entityHref(item)}>
                      <span className="profile__place-copy"><strong>{item.name}</strong></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
