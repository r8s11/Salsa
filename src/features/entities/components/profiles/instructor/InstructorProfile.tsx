import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDocumentMeta } from "../../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../../utils/seo";
import { entityExternalLinks } from "../../../model/externalLinks";
import { entityLocation, eventDateParts, eventSummaryTimeZone } from "../../../model/format";
import { useMetros } from "../../../../metros/hooks/useMetros";
import { useInstructorTeaching } from "../../../hooks/useInstructorTeaching";
import { useEducationalEvents } from "../../../hooks/useEducationalEvents";
import { useInstructorProfile } from "../../../hooks/useInstructorProfile";
import { useInstructorTrustLabels } from "../../../hooks/useInstructorTrustLabels";
import { useEntityRoster } from "../../../hooks/useEntityRoster";
import { useInstructorSchoolOffers } from "../../../hooks/useInstructorSchoolOffers";
import { ENTITY_LABELS, canonicalEntityHref, entityHref, linkedProfileHref, profileMedia, type EntityDetail } from "../../../model";
import { EntityClaimControl } from "../../../../workspaces/components/public/EntityClaimControl";
import { EntityEditButton } from "../EntityEditButton";
import { InstructorTeaching } from "./InstructorTeaching";
import { InstructorTeachingEvents } from "./InstructorTeachingEvents";
import { InstructorSchoolOffers } from "./InstructorSchoolOffers";
import { InstructorBookButton, InstructorInquiryPanel } from "../../../../instructor-inquiries/components/InstructorInquiryEntry";
import { SaveInstructor } from "../../../../instructor-saves/components/SaveInstructor";
import ActionGrid from "@/components/profile/ActionGrid";
import CardLabel from "@/components/profile/CardLabel";
import EmptyNote from "@/components/profile/EmptyNote";
import { CalendarMoreLink } from "@/components/profile/MoreLink";
import ProfileCard from "@/components/profile/ProfileCard";
import ProfileHero from "@/components/profile/ProfileHero";
import ProfileSection from "@/components/profile/ProfileSection";
import RowList from "@/components/profile/RowList";
import UpcomingCard from "@/components/profile/UpcomingCard";
import { initials } from "@/shared/utils/initials";
import { shareLabel, shareStatusText, useShareLink } from "@/components/profile/useShareLink";
import TrustLabels from "@/components/profile/TrustLabels";
import { ProfileMediaStrip } from "../ProfileMediaStrip";
import { PAST_LIMIT } from "../ProfileParts";
import { AboutSection, BackgroundSection, GallerySection, PlacesSection, PracticeSection, VideosSection } from "@/components/profile/sections/ProfileSections";
import { SafeImage, type InstructorRenderProps } from "@/components/profile/sections/sectionTypes";
import { classifySource, rememberPathname, trackInstructor } from "../../../api/trackInstructor";

export function InstructorProfile({ detail }: { detail: EntityDetail }) {
  const { entity } = detail;
  const { data: teaching } = useInstructorTeaching(entity.slug);
  const { data: educational } = useEducationalEvents(entity.id);
  const { data: profile } = useInstructorProfile(entity.slug);
  const { data: trustLabels } = useInstructorTrustLabels([entity.slug]);
  const { data: schools } = useEntityRoster("instructor", entity.slug);
  const { data: schoolOffers } = useInstructorSchoolOffers(entity.slug);
  const canonicalPath = canonicalEntityHref(entity);
  useDocumentMeta({
    title: entity.name,
    description: profile?.introduction ?? entity.description ?? `Classes, workshops, and events with ${entity.name} on Salsa Segura.`,
    canonical: canonicalPath ? canonicalUrl(canonicalPath) : undefined,
    robots: canonicalPath ? "index, follow" : "noindex, follow",
    image: profile?.photo_url ?? entity.image_url,
  });
  return (
    <InstructorProfileView
      detail={detail}
      data={{
        teaching: teaching ?? null,
        profile: profile ?? null,
        educational: educational ?? null,
        trust: trustLabels?.find((row) => row.slug === entity.slug) ?? null,
        schools: schools ?? [],
        schoolOffers: schoolOffers ?? [],
      }}
    />
  );
}

/**
 * The public instructor page from given data. With `preview`, nothing is live:
 * the inquiry button is inert and no form opens.
 */
export function InstructorProfileView({ detail, data, preview = false }: InstructorRenderProps) {
  const { entity, upcoming, past, related } = detail;
  const { teaching, profile, educational, trust, schools = [], schoolOffers = [] } = data;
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

  useEffect(() => {
    if (!preview && entity.slug) {
      const source = classifySource(document.referrer);
      trackInstructor(entity.slug, "view", source);
      rememberPathname(window.location.pathname);
    }
  }, [entity, preview]);
  return (
    <article className="pf-page inp" aria-labelledby="instructor-profile-title" inert={preview || undefined}>
      <ProfileHero
        crumbs={[{ label: "Directory", to: "/discover" }, { label: "Instructors", to: "/instructors" }]}
        eyebrow={`Instructor${location ? ` · ${location}` : ""}`}
        name={entity.name}
        titleId="instructor-profile-title"
        pills={socials.slice(0, 3).map((s) => ({ key: s.key, label: s.label, href: s.href }))}
        actions={preview ? undefined : <EntityEditButton kind="instructor" id={entity.id} />}
        shareLabel={shareLabel(shareState)}
        shareDone={copied}
        onShare={preview ? undefined : () => void share()}
        avatar={{ photoUrl: profile?.photo_url ?? entity.image_url, position: entity.image_position, initials: initials(entity.name), shape: "circle" }}
      >
        {heroStyles.length > 0 && <p className="pf-prose">{heroStyles.join(" · ")}</p>}
        <TrustLabels labels={trust} />
        <InstructorBookButton intake={teaching?.intake} inert={preview} expanded={booking} trigger={bookButton} onOpen={() => { if (booking) { dismiss(); } else { trackInstructor(entity.slug, "book_click", "na"); setBooking(true); } }} />
        <SaveInstructor instructorId={entity.id} label="Save instructor" />
      </ProfileHero>

      <p className="pf-page__status" role="status" aria-live="polite">
        {shareStatusText(shareState)}
      </p>

      {profile?.cover_url && <div className="inp__cover"><SafeImage src={profile.cover_url} alt={`${entity.name}'s cover`} /></div>}

      <ProfileMediaStrip items={media} label={`Photos from ${entity.name}'s nights`} />

      <div className="pf-page__grid">
        <div className="pf-page__main">
          {!preview && booking && teaching?.intake === "open" && <InstructorInquiryPanel slug={entity.slug} name={entity.name} onDismiss={dismiss} />}

          <AboutSection profile={profile} first={first} description={entity.description} />

          <PracticeSection profile={profile} styles={styles} specialties={specialties} levelsFromOffers={offeredLevels} />

          <InstructorTeaching teaching={teaching} />
          <InstructorTeachingEvents events={educational ?? null} />
          <InstructorSchoolOffers offers={schoolOffers} />
          <BackgroundSection profile={profile} />
          <GallerySection profile={profile} />
          <VideosSection profile={profile} preview={preview} />
        </div>

        <aside className="pf-page__side inp__side" aria-label={`Visiting ${entity.name}`}>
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
              <Link className="pf-link" to={linkedProfileHref(entity.linked_profile)}>
                DJ profile: {entity.linked_profile.name}
              </Link>
            )}
          </ProfileCard>}

          {schools.length > 0 && (
            <ProfileCard as="section" variant="line" labelledBy="inp-schools">
              <CardLabel id="inp-schools">Teaches at</CardLabel>
              <RowList
                dense
                items={schools.map((school) => ({
                  id: school.id,
                  href: entityHref(school),
                  title: school.name,
                  meta: "Confirmed current appointment",
                  when: "",
                  dot: "muted",
                }))}
              />
            </ProfileCard>
          )}
        </aside>

        {past.length > 0 && (
          <ProfileSection id="inp-past" title="Past nights" className="pf-page__past">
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
            {past.length > PAST_LIMIT && <CalendarMoreLink />}
          </ProfileSection>
        )}
      </div>

      <footer className="pf-page__footer">
        {entity.origin === "flyer" && (
          <p className="pf-page__note">Added from an event flyer after review. Details have not been independently verified.</p>
        )}
        {!preview && <EntityClaimControl kind="instructor" entity={entity} />}
      </footer>
    </article>
  );
}

