import { useDocumentMeta } from "../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../utils/seo";
import { entityExternalLinks } from "../../model/externalLinks";
import { entityLocation, eventDateParts, eventSummaryTimeZone } from "../../model/format";
import { useMetros } from "../../../metros/hooks/useMetros";
import { entityHref, profileMedia, type EntityDetail } from "../../model";
import { EntityClaimControl } from "../../../workspaces/components/public/EntityClaimControl";
import { EntityDjLinks } from "./EntityDjLinks";
import { EntityEditButton } from "./EntityEditButton";
import { NightRow, PAST_LIMIT, RelatedGroups } from "./ProfileParts";
import { ProfileLinks, ProfileNext, ProfileShell, type ProfileLink } from "./ProfileShell";

/** Venue pages share the school and instructor profile frame: hero, door card, nights, past. */
export function VenueProfile({ detail }: { detail: EntityDetail }) {
  const { entity, upcoming, past, venue_visit_access_note: accessNote } = detail;
  const { website, instagram } = entityExternalLinks(entity);
  const { metros } = useMetros();
  const location = entityLocation(entity, metros);
  useDocumentMeta({
    title: entity.name,
    description: entity.description ?? `Find venue information and related dance events on Salsa Segura.`,
    canonical: canonicalUrl(entityHref(entity)),
    robots: "index, follow",
    image: entity.image_url,
  });
  const djs = detail.related.filter((item) => item.kind === "dj");
  const related = detail.related.filter((item) => item.kind !== "dj");
  const next = upcoming[0];
  const nextParts = next ? eventDateParts(next.event_date, eventSummaryTimeZone(next)) : undefined;
  const links: ProfileLink[] = [
    ...(instagram ? [{ label: "Instagram", href: instagram }] : []),
    ...(website ? [{ label: "Website", href: website }] : []),
  ];

  return (
    <ProfileShell
      variant="venue"
      titleId="venue-profile-title"
      crumb={{ label: "Venues", to: "/venues" }}
      name={entity.name}
      where={location}
      tagline={entity.description}
      imageUrl={entity.image_url}
      media={profileMedia(detail)}
      door={
        <>
          {next && (
            <ProfileNext
              to={entityHref({ kind: "event", slug: next.slug })}
              day={nextParts?.day}
              month={nextParts?.month}
              label={`Next up${nextParts ? ` · ${nextParts.weekday} ${nextParts.day} ${nextParts.month}, ${nextParts.time}` : ""}`}
              title={next.title}
              location={next.location}
            />
          )}
          <ProfileLinks name={entity.name} links={links} />
        </>
      }
      adminSlot={<EntityEditButton kind="venue" id={entity.id} />}
      note={entity.origin === "flyer" ? "Added from an event flyer after review. Business details have not been independently verified." : null}
      main={
        <section aria-labelledby="venue-upcoming">
          <h2 id="venue-upcoming">Upcoming nights</h2>
          {upcoming.length === 0 ? (
            <p className="profile__empty">No upcoming nights listed yet.</p>
          ) : (
            <ul className="profile__nights">{upcoming.map((event) => <li key={event.id}><NightRow event={event} /></li>)}</ul>
          )}
        </section>
      }
      side={
        <>
          <section className="profile__card" aria-labelledby="venue-access">
            <h2 id="venue-access">Visit and access</h2>
            {accessNote ? (
              <div className="profile__venue-access">
                <p>{accessNote}</p>
                <p className="profile__empty">Provided by the venue. Confirm details before you go.</p>
              </div>
            ) : (
              <p className="profile__empty">Ask the venue</p>
            )}
          </section>
          <EntityDjLinks kind="venue" slug={entity.slug} djs={djs} />
          {related.length > 0 && (
            <aside className="profile__card" aria-labelledby="venue-related">
              <h2 id="venue-related">Listed alongside</h2>
              <RelatedGroups related={related} />
            </aside>
          )}
        </>
      }
      past={
        past.length > 0 && (
          <section className="profile__past" aria-labelledby="venue-past">
            <h2 id="venue-past">Past nights</h2>
            <ul className="profile__nights">{past.slice(0, PAST_LIMIT).map((event) => <li key={event.id}><NightRow event={event} /></li>)}</ul>
          </section>
        )
      }
      footer={<EntityClaimControl kind="venue" entity={entity} />}
    />
  );
}
