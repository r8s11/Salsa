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
import { InstructorTeaching } from "./InstructorTeaching";
import { InstructorBookButton, InstructorInquiryPanel } from "../../instructor-inquiries/components/InstructorInquiryEntry";

const LEVELS: TeachingLevel[] = ["beginner", "intermediate", "advanced"];

export function InstructorProfile({ detail }: { detail: EntityDetail }) {
  const { entity, upcoming, past, related } = detail;
  const { website, instagram } = entityExternalLinks(entity);
  const { metros } = useMetros();
  const location = entityLocation(entity, metros);
  const { data: teaching } = useInstructorTeaching(entity.slug);
  const [booking, setBooking] = useState(false);
  const { copied, share } = useShareLink(entityHref(entity));
  useDocumentMeta({
    title: entity.name,
    description: entity.description ?? `Classes, workshops, and events with ${entity.name} on Salsa Segura.`,
    canonical: canonicalUrl(entityHref(entity)),
    robots: "index, follow",
    image: entity.image_url,
  });

  const first = entity.name.split(" ")[0];
  const styles = related.filter((item) => item.kind === "style");
  const places = related.filter((item) => item.kind !== "style");
  const socials = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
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

          <ProfileSection id="inp-about" title={`About ${first}`}>
            {entity.description ? (
              <p className="inp__body">{entity.description}</p>
            ) : (
              <EmptyBlock icon="✎" title="No introduction yet" text="Tell students how you teach and what to expect in your first class." />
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