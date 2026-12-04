import { useState } from "react";
import { Link } from "react-router-dom";
import { Image, Pencil } from "lucide-react";
import { useDocumentMeta } from "../../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../../utils/seo";
import { entityExternalLinks } from "../../../model/externalLinks";
import { entityLocation, eventDateParts, eventSummaryTimeZone } from "../../../model/format";
import { useMetros } from "../../../../metros/hooks/useMetros";
import { useInstructorTeaching } from "../../../hooks/useInstructorTeaching";
import { LEVEL_LABELS, type TeachingLevel } from "../../../model/teaching";
import { ENTITY_LABELS, entityHref, profileMedia, type EntityDetail } from "../../../model";
import { EntityClaimControl } from "../../../../workspaces/components/public/EntityClaimControl";
import { EntityEditButton } from "../EntityEditButton";
import { InstructorTeaching } from "./InstructorTeaching";
import { InstructorBookButton, InstructorInquiryPanel } from "../../../../instructor-inquiries/components/InstructorInquiryEntry";
import ActionGrid from "../../../profile-kit/ActionGrid";
import CardLabel from "../../../profile-kit/CardLabel";
import ChipList from "../../../profile-kit/ChipList";
import EmptyBlock from "../../../profile-kit/EmptyBlock";
import EmptyNote from "../../../profile-kit/EmptyNote";
import LevelGrid from "../../../profile-kit/LevelGrid";
import type { Level, LevelName } from "../../../profile-kit/profileTypes";
import MoreLink from "../../../profile-kit/MoreLink";
import ProfileCard from "../../../profile-kit/ProfileCard";
import ProfileHero from "../../../profile-kit/ProfileHero";
import ProfileSection from "../../../profile-kit/ProfileSection";
import RowList from "../../../profile-kit/RowList";
import UpcomingCard from "../../../profile-kit/UpcomingCard";
import { initialsOf } from "../../../profile-kit/profileUtils";
import { useShareLink } from "../../../profile-kit/useShareLink";
import { ProfileMediaStrip } from "../ProfileMediaStrip";
import { PAST_LIMIT } from "../ProfileParts";
import "./InstructorProfile.css";

const SPECIALTY_LABELS: Record<string, string> = { instructor: "Instructor", musician: "Musician", dance_performer: "Dance performer" };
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
  const specialties = (entity.specialties ?? []).filter((specialty) =>
    specialty === "instructor" || specialty === "musician" || specialty === "dance_performer"
  );
  const places = related.filter((item) => item.kind !== "style");
  const media = profileMedia(detail);
  const socials = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
  ];
  const offers = teaching?.offers ?? [];
  const levels: Level[] = LEVELS.flatMap((level) => {
    const count = offers.filter((offer) => offer.levels.includes(level) || offer.levels.includes("all_levels")).length;
    const name = LEVEL_LABELS[level] as LevelName;
    return count > 0 ? [{ name, offered: true, note: `${count} ${count === 1 ? "offer" : "offers"}` }] : [];
  });

  return (
    <article className="inp" aria-labelledby="instructor-profile-title">
      <ProfileHero
        crumbs={[{ label: "Directory", to: "/discover" }, { label: "Instructors", to: "/instructors" }]}
        eyebrow={`Instructor${location ? ` · ${location}` : ""}`}
        name={entity.name}
        titleId="instructor-profile-title"
        pills={socials.slice(0, 3).map((s) => ({ key: s.key, label: s.label, href: s.href }))}
        actions={<EntityEditButton kind="instructor" id={entity.id} />}
        shareLabel={copied ? "Link copied" : "Share"}
        onShare={() => void share()}
        avatar={{ photoUrl: entity.image_url, position: entity.image_position, initials: initialsOf(entity.name), shape: "circle" }}
      />

      <ProfileMediaStrip items={media} label={`Photos from ${entity.name}'s nights`} />

      <div className="inp__grid">
        <div className="inp__left">
          {booking && <InstructorInquiryPanel slug={entity.slug} name={entity.name} />}

          <ProfileSection id="inp-about" title={`About ${first}`}>
            {entity.description ? (
              <p className="inp__body">{entity.description}</p>
            ) : (
              <EmptyBlock icon={<Pencil size={20} />} title="No introduction yet" text="This instructor hasn't added an introduction." />
            )}
          </ProfileSection>

          <ProfileSection id="inp-styles" title="Styles & levels">
            {styles.length > 0 ? (
              <ChipList items={styles.map((style) => ({ label: style.name, to: entityHref(style) }))} />
            ) : (
              <EmptyNote title="No styles listed" text="No dance styles are listed on this profile yet." />
            )}
            {teaching && <LevelGrid levels={levels} />}
            {specialties.length > 0 && (
              <section aria-labelledby="instructor-specialties">
                <h3 id="instructor-specialties">Artist specialties</h3>
                <ul className="profile__styles">
                  {specialties.map((specialty) => (
                    <li key={specialty}>{SPECIALTY_LABELS[specialty] ?? specialty}</li>
                  ))}
                </ul>
              </section>
            )}
          </ProfileSection>

          {media.length === 0 && (
            <ProfileSection id="inp-media" title="Clips & photos">
              <EmptyBlock icon={<Image size={20} />} title="No media yet" text="Photos appear here when linked events have flyers." />
            </ProfileSection>
          )}

          <InstructorTeaching slug={entity.slug} />
        </div>

        <aside className="inp__side" aria-label={`Visiting ${entity.name}`}>
          <UpcomingCard
            id="inp-up"
            title="Upcoming classes & workshops"
            items={upcoming.slice(0, 3).map((event) => {
              const parts = eventDateParts(event.event_date, eventSummaryTimeZone(event));
              return {
                id: event.id,
                href: entityHref({ kind: "event", slug: event.slug }),
                top: parts?.month ?? "",
                day: parts?.day ?? "",
                title: event.title,
                meta: [parts ? `${parts.weekday} · ${parts.time}` : "", event.location].filter(Boolean).join(" · "),
              };
            })}
            moreHref="/calendar"
            empty={<EmptyNote title="No classes scheduled" text="Nothing coming up. Check the full calendar or reach out directly." />}
          />

          <ProfileSection id="inp-where" title={`Where ${first} teaches`} size="md" className="inp__where">
            {places.length > 0 ? (
              <RowList
                dense
                items={places.map((place) => ({
                  id: place.id,
                  href: entityHref(place),
                  title: place.name,
                  meta: ENTITY_LABELS[place.kind],
                  when: "",
                  dot: place.kind === "school" ? "gold" : "red",
                }))}
              />
            ) : (
              <EmptyNote title="No locations linked" text="No schools or venues are listed on this profile yet." />
            )}
          </ProfileSection>

          <ProfileCard as="section" variant="line" labelledBy="inp-contact">
            <CardLabel id="inp-contact">Contact &amp; socials</CardLabel>
            <InstructorBookButton slug={entity.slug} onOpen={() => setBooking(true)} />
            {socials.length > 0 ? (
              <ActionGrid hover="red" items={socials} />
            ) : (
              <EmptyNote title="No contact links" text="No website or social links are listed." />
            )}
            {entity.linked_profile && (
              <Link
                className="inp__linked"
                to={
                  entity.linked_profile.kind === "dj"
                    ? `/dj/${entity.linked_profile.slug}`
                    : entity.linked_profile.kind === "instructor"
                      ? `/i/${entity.linked_profile.slug}`
                      : `/a/${entity.linked_profile.slug}`
                }
              >
                DJ profile: {entity.linked_profile.name}
              </Link>
            )}
          </ProfileCard>
        </aside>

        {past.length > 0 && (
          <ProfileSection id="inp-past" title="Past nights" className="inp__past">
            <RowList
              items={past.slice(0, PAST_LIMIT).map((event) => {
                const parts = eventDateParts(event.event_date, eventSummaryTimeZone(event));
                return {
                  id: event.id,
                  href: entityHref({ kind: "event", slug: event.slug }),
                  title: event.title,
                  meta: [parts ? `${parts.weekday} · ${parts.time}` : "", event.location].filter(Boolean).join(" · "),
                  when: parts ? `${parts.month} ${parts.day}` : "",
                  dot: "muted",
                };
              })}
            />
            {past.length > PAST_LIMIT && <MoreLink to="/calendar">Full calendar →</MoreLink>}
          </ProfileSection>
        )}
      </div>

      <footer className="inp__footer">
        {entity.origin === "flyer" && (
          <p className="inp__note">Added from an event flyer after review. Details have not been independently verified.</p>
        )}
        <EntityClaimControl kind="instructor" entity={entity} />
      </footer>
    </article>
  );
}