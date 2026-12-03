import { useState } from "react";
import { Link } from "react-router-dom";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../utils/seo";
import { entityExternalLinks } from "../externalLinks";
import { entityLocation, eventDateParts, eventSummaryTimeZone, formatEventDate } from "../format";
import { useMetros } from "../../metros/hooks/useMetros";
import { ENTITY_LABELS, entityHref, profileMedia, type EntityDetail, type EventSummary, type PublicEntityRef } from "../model";
import { EntityClaimControl } from "../../workspaces/components/public/EntityClaimControl";
import { EntityEditButton } from "./EntityEditButton";
import { ProfileLinks, ProfileNext, ProfileNight, ProfileShell, type ProfileLink } from "./ProfileShell";
import { InstructorTeaching } from "./InstructorTeaching";
import { InstructorBookButton, InstructorInquiryPanel } from "../../instructor-inquiries/components/InstructorInquiryEntry";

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

export const PAST_LIMIT = 6;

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

export function InstructorProfile({ detail }: { detail: EntityDetail }) {
  const { entity, upcoming, past, related } = detail;
  const specialties = (entity.specialties ?? []).filter((specialty) =>
    specialty === "instructor" || specialty === "musician" || specialty === "dance_performer"
  );
  const { website, instagram } = entityExternalLinks(entity);
  const { metros } = useMetros();
  const location = entityLocation(entity, metros);
  const [booking, setBooking] = useState(false);
  useDocumentMeta({
    title: entity.name,
    description: entity.description ?? `Classes, workshops, and events with ${entity.name} on Salsa Segura.`,
    canonical: canonicalUrl(entityHref(entity)),
    robots: "index, follow",
    image: entity.image_url,
  });
  const nextParts = upcoming[0] ? eventDateParts(upcoming[0].event_date, eventSummaryTimeZone(upcoming[0])) : undefined;
  const links: ProfileLink[] = [
    ...(instagram ? [{ label: "Instagram", href: instagram }] : []),
    ...(website ? [{ label: "Website", href: website }] : []),
  ];

  return (
    <ProfileShell
      variant="instructor"
      titleId="instructor-profile-title"
      crumb={{ label: "Instructors", to: "/instructors" }}
      name={entity.name}
      where={location}
      tagline={entity.description}
      imageUrl={entity.image_url}
      media={profileMedia(detail)}
      door={
        <>
          {upcoming[0] && (
            <ProfileNext
              to={entityHref({ kind: "event", slug: upcoming[0].slug })}
              day={nextParts?.day}
              month={nextParts?.month}
              label={`Next up${nextParts ? ` · ${nextParts.weekday} ${nextParts.day} ${nextParts.month}, ${nextParts.time}` : ""}`}
              title={upcoming[0].title}
              location={upcoming[0].location}
            />
          )}
          <InstructorBookButton slug={entity.slug} onOpen={() => setBooking(true)} />
          <ProfileLinks name={entity.name} links={links} />
          {entity.linked_profile && (
            <Link className="profile__place" to={
              entity.linked_profile.kind === "dj"
                ? `/dj/${entity.linked_profile.slug}`
                : entity.linked_profile.kind === "instructor"
                  ? `/i/${entity.linked_profile.slug}`
                  : `/a/${entity.linked_profile.slug}`
            }>
              DJ profile: {entity.linked_profile.name}
            </Link>
          )}
        </>
      }
      adminSlot={<EntityEditButton kind="instructor" id={entity.id} />}
      note={entity.origin === "flyer" ? "Added from an event flyer after review. Details have not been independently verified." : null}
      main={
        <>
          {booking && <InstructorInquiryPanel slug={entity.slug} name={entity.name} />}
          <InstructorTeaching slug={entity.slug} />
          {specialties.length > 0 && (
            <section aria-labelledby="instructor-specialties">
              <h2 id="instructor-specialties">Artist specialties</h2>
              <ul className="profile__styles">
                {specialties.map((specialty) => (
                  <li key={specialty}>
                    {specialty === "instructor"
                      ? "Instructor"
                      : specialty === "musician"
                        ? "Musician"
                        : "Dance performer"}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="instructor-upcoming">
            <h2 id="instructor-upcoming">Teaching next</h2>
            {upcoming.length === 0 ? (
              <p className="profile__empty">No upcoming classes or events listed yet.</p>
            ) : (
              <ul className="profile__nights">{upcoming.map((event) => <li key={event.id}><NightRow event={event} /></li>)}</ul>
            )}
          </section>
        </>
      }
      side={
        related.length > 0 ? (
          <aside className="profile__card" aria-labelledby="instructor-related">
            <h2 id="instructor-related">Listed alongside</h2>
            <RelatedGroups related={related} />
          </aside>
        ) : undefined
      }
      past={
        past.length > 0 && (
          <section className="profile__past" aria-labelledby="instructor-past">
            <h2 id="instructor-past">Past nights</h2>
            <ul className="profile__nights">{past.slice(0, PAST_LIMIT).map((event) => <li key={event.id}><NightRow event={event} /></li>)}</ul>
          </section>
        )
      }
      footer={<EntityClaimControl kind="instructor" entity={entity} />}
    />
  );
}
