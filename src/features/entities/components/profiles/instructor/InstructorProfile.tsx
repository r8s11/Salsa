import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDocumentMeta } from "../../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../../utils/seo";
import { entityExternalLinks } from "../../../model/externalLinks";
import { entityLocation, eventDateParts, eventSummaryTimeZone } from "../../../model/format";
import { useMetros } from "../../../../metros/hooks/useMetros";
import { useInstructorTeaching } from "../../../hooks/useInstructorTeaching";
import { useInstructorProfile } from "../../../hooks/useInstructorProfile";
import { ENTITY_LABELS, entityHref, profileMedia, type EntityDetail } from "../../../model";
import { EntityClaimControl } from "../../../../workspaces/components/public/EntityClaimControl";
import { EntityEditButton } from "../EntityEditButton";
import { InstructorTeaching } from "./InstructorTeaching";
import { InstructorBookButton, InstructorInquiryPanel } from "../../../../instructor-inquiries/components/InstructorInquiryEntry";
import ActionGrid from "../../../profile-kit/ActionGrid";
import CardLabel from "../../../profile-kit/CardLabel";
import EmptyNote from "../../../profile-kit/EmptyNote";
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
import { AboutSection, BackgroundSection, EmptySlot, GallerySection, PlacesSection, PracticeSection, VideosSection } from "./sections/ProfileSections";
import { SafeImage, type InstructorRenderProps } from "./sections/profileTypes";
import "./InstructorProfile.css";

export function InstructorProfile({ detail }: { detail: EntityDetail }) {
  const { entity } = detail;
  const { data: teaching } = useInstructorTeaching(entity.slug);
  const { data: profile } = useInstructorProfile(entity.slug);
  useDocumentMeta({
    title: entity.name,
    description: profile?.introduction ?? entity.description ?? `Classes, workshops, and events with ${entity.name} on Salsa Segura.`,
    canonical: canonicalUrl(entityHref(entity)),
    robots: "index, follow",
    image: profile?.photo_url ?? entity.image_url,
  });
  return <InstructorProfileView detail={detail} data={{ teaching: teaching ?? null, profile: profile ?? null }} />;
}

/**
 * The public instructor page from given data. With `preview`, nothing is live:
 * the inquiry button is inert and no form opens.
 */
export function InstructorProfileView({ detail, data, preview = false }: InstructorRenderProps) {
  const { entity, upcoming, past, related } = detail;
  const { teaching, profile } = data;
  const { website, instagram } = entityExternalLinks(entity);
  const { metros } = useMetros();
  const location = profile?.primary_metro?.name ?? entityLocation(entity, metros);
  const [booking, setBooking] = useState(false);
  const bookButton = useRef<HTMLButtonElement>(null);
  const { copied, state: shareState, share } = useShareLink(entityHref(entity), entity.name);

  const first = entity.name.split(" ")[0];
  const styles = related.filter((item) => item.kind === "style").map((style) => ({ id: style.id, name: style.name, href: entityHref(style) }));
  const specialties = profile?.specialties ?? entity.specialties ?? [];
  const places = related.filter((item) => item.kind !== "style");
  const media = profileMedia(detail);
  const socials = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
    ...Object.entries(profile?.links ?? {}).map(([network, href]) => ({ key: network, label: network.replaceAll("_", " "), href })),
  ];
  const offeredLevels = [...new Set((teaching?.offers ?? []).flatMap((offer) => offer.levels))];
  const heroStyles = profile?.styles?.map(({ name }) => name) ?? styles.map(({ name }) => name);

  function dismiss() {
    setBooking(false);
    bookButton.current?.focus();
  }

  return (
    <article className="inp" aria-labelledby="instructor-profile-title" inert={preview || undefined}>
      <ProfileHero
        crumbs={[{ label: "Directory", to: "/discover" }, { label: "Instructors", to: "/instructors" }]}
        eyebrow={`Instructor${location ? ` · ${location}` : ""}`}
        name={entity.name}
        titleId="instructor-profile-title"
        pills={socials.slice(0, 3).map((s) => ({ key: s.key, label: s.label, href: s.href }))}
        actions={preview ? undefined : <EntityEditButton kind="instructor" id={entity.id} />}
        shareLabel={copied ? (shareState === "shared" ? "Shared" : "Link copied") : "Share"}
        onShare={preview ? undefined : () => void share()}
        avatar={{ photoUrl: profile?.photo_url ?? entity.image_url, position: entity.image_position, initials: initialsOf(entity.name), shape: "circle" }}
      >
        {heroStyles.length > 0 && <p className="inp__body">{heroStyles.join(" · ")}</p>}
        <InstructorBookButton intake={teaching?.intake} inert={preview} expanded={booking} trigger={bookButton} onOpen={() => booking ? dismiss() : setBooking(true)} />
        {/* Session 120: save control beside the identity. */}
        <EmptySlot id="inp-save-slot" />
      </ProfileHero>

      <p className="inp__share-status" role="status" aria-live="polite">
        {preview ? "" : shareState === "failed" ? "Sharing failed. Copy the address from the bar instead." : shareState === "copied" ? "Link copied." : shareState === "shared" ? "Shared." : ""}
      </p>

      {profile?.cover_url && <div className="inp__cover"><SafeImage src={profile.cover_url} alt={`${entity.name}'s cover`} /></div>}

      <ProfileMediaStrip items={media} label={`Photos from ${entity.name}'s nights`} />

      <div className="inp__grid">
        <div className="inp__left">
          {!preview && booking && teaching?.intake === "open" && <InstructorInquiryPanel slug={entity.slug} name={entity.name} onDismiss={dismiss} />}

          <AboutSection profile={profile} first={first} description={entity.description} />

          <PracticeSection profile={profile} styles={styles} specialties={specialties} levelsFromOffers={offeredLevels} />

          <InstructorTeaching teaching={teaching} />
          <BackgroundSection profile={profile} />
          <GallerySection profile={profile} />
          <VideosSection profile={profile} preview={preview} />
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

          <PlacesSection
            first={first}
            profile={profile}
            places={places.map((place) => ({ id: place.id, href: entityHref(place), title: place.name, meta: ENTITY_LABELS[place.kind], dot: place.kind === "school" ? "gold" : "red" }))}
          />

          {(socials.length > 0 || entity.linked_profile) && <ProfileCard as="section" variant="line" labelledBy="inp-contact">
            <CardLabel id="inp-contact">Contact &amp; socials</CardLabel>
            {socials.length > 0 && <ActionGrid hover="red" items={socials} />}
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
          </ProfileCard>}

          {/* Session 114: affiliated schools. */}
          <EmptySlot id="inp-affiliated-schools-slot" />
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
        {!preview && <EntityClaimControl kind="instructor" entity={entity} />}
      </footer>
    </article>
  );
}

