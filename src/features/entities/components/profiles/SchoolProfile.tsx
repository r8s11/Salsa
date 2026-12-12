import { Link } from "react-router-dom";
import { entityExternalLinks } from "../../model/externalLinks";
import {
  ENTITY_LABELS,
  entityHref,
  profileMedia,
  type EntityDetail,
  type PublicEntityRef,
} from "../../model";
import { useEntityRoster } from "../../hooks/useEntityRoster";
import { EntityClaimControl } from "../../../workspaces/components/public/EntityClaimControl";
import { SchoolOfferingsSection } from "../../../workspaces/components/public/SchoolOfferingsSection";
import { EntityEditButton } from "./EntityEditButton";
import VenueMapCard from "../../../events/components/VenueMapCard";
import CardLabel from "@/components/profile/CardLabel";
import ChipList from "@/components/profile/ChipList";
import EmptyNote from "@/components/profile/EmptyNote";
import ProfileCard from "@/components/profile/ProfileCard";
import ProfileHero from "@/components/profile/ProfileHero";
import ProfileSection from "@/components/profile/ProfileSection";
import ProfileTile from "@/components/profile/ProfileTile";
import RowList from "@/components/profile/RowList";
import TileGrid from "@/components/profile/TileGrid";
import UpcomingCard from "@/components/profile/UpcomingCard";
import { initials } from "@/shared/utils/initials";
import { shareLabel, shareStatusText, useShareLink } from "@/components/profile/useShareLink";
import { ProfileMediaStrip } from "./ProfileMediaStrip";
import { PAST_LIMIT } from "./ProfileParts";
import { eventRowItem, upcomingRowItem } from "./profileRowItems";
import { mapsHref } from "@/utils/ics";

const UPCOMING_LIMIT = 3;

/** A side card of linked places, one row each. */
function RefCard({ id, title, refs }: { id: string; title: string; refs: PublicEntityRef[] }) {
  if (refs.length === 0) return null;
  return (
    <ProfileCard as="section" variant="line" labelledBy={id}>
      <CardLabel id={id}>{title}</CardLabel>
      <RowList
        dense
        items={refs.map((ref) => ({
          id: `${ref.kind}:${ref.id}`,
          href: entityHref(ref),
          title: ref.name,
          meta: ENTITY_LABELS[ref.kind],
          when: "",
          dot: "muted",
        }))}
      />
    </ProfileCard>
  );
}

export function SchoolProfile({ detail }: { detail: EntityDetail }) {
  const { entity: school, upcoming, past, related } = detail;
  const next = upcoming[0];
  const { website, instagram } = entityExternalLinks(school);
  const { copied, state: shareState, share } = useShareLink(entityHref(school), school.name);

  const town = [school.city, school.state_region].filter(Boolean).join(", ");
  const addressQuery = [school.address, town].filter(Boolean).join(", ");
  const directions = mapsHref(addressQuery ? `${school.name}, ${addressQuery}` : null);

  const { data: roster } = useEntityRoster("school", school.slug);
  const byKind = (kind: PublicEntityRef["kind"]) => related.filter((ref) => ref.kind === kind);
  // Confirmed appointments and event co-appearance are two different claims:
  // the roster comes from the relationship contract, related from shared events.
  const confirmed = roster ?? [];
  const confirmedIds = new Set(confirmed.map((person) => person.id));
  const seenAtEvents = byKind("instructor").filter((person) => !confirmedIds.has(person.id));
  const styles = byKind("style").filter((ref) => ref.category === "dance_style");
  const venues = byKind("venue");
  const listedWith = related.filter(
    (ref) => ref.kind === "organizer" || ref.kind === "series" || ref.kind === "school"
  );
  const metro = byKind("city")[0] ?? null;
  const socials = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
  ];

  return (
    <article className="pf-page" aria-labelledby="school-profile-title">
      <ProfileHero
        crumbs={[{ label: "Directory", to: "/discover" }, { label: "Schools", to: "/schools" }]}
        eyebrow="Dance school"
        name={school.name}
        titleId="school-profile-title"
        pills={socials}
        actions={<EntityEditButton kind="school" id={school.id} />}
        shareLabel={shareLabel(shareState)}
        shareDone={copied}
        onShare={() => void share()}
        avatar={{
          photoUrl: school.image_url,
          position: school.image_position,
          initials: initials(school.name),
          shape: "rounded",
        }}
      >
        {town && <p className="pf-page__where">{town}</p>}
        {next && (
          <p className="pf-page__next">
            <span className="pf-muted">Next class</span>
            <Link to={entityHref({ kind: "event", slug: next.slug })}>{next.title}</Link>
          </p>
        )}
      </ProfileHero>

      <p className="pf-page__status" role="status" aria-live="polite">
        {shareStatusText(shareState)}
      </p>

      <ProfileMediaStrip items={profileMedia(detail)} label={`Photos from ${school.name}'s nights`} />

      <div className="pf-page__grid">
        <div className="pf-page__main">
          {school.description && (
            <ProfileSection id="school-about" title="About the school">
              <p className="pf-prose">{school.description}</p>
            </ProfileSection>
          )}
          {styles.length > 0 && (
            <ProfileSection id="school-styles" title="Styles & levels">
              <ChipList
                items={styles.map((style) => ({ id: style.id, label: style.name, to: entityHref(style) }))}
                label="Dance styles taught"
              />
            </ProfileSection>
          )}
          <SchoolOfferingsSection slug={school.slug} schoolName={school.name} />
          {confirmed.length > 0 && (
            <ProfileSection id="school-instructors" title="Instructors at this school">
              <p className="pf-page__note">Confirmed current teaching appointments. The school and the instructor both agreed to list this link.</p>
              <TileGrid>
                {confirmed.map((person) => (
                  <li key={person.id}>
                    <ProfileTile
                      href={entityHref(person)}
                      name={person.name}
                      meta={ENTITY_LABELS.instructor}
                      photoUrl={person.image_url}
                      initials={initials(person.name)}
                      variant="person"
                    />
                  </li>
                ))}
              </TileGrid>
            </ProfileSection>
          )}
          {seenAtEvents.length > 0 && (
            <ProfileSection id="school-instructors-seen" title="Seen at this school's events">
              <p className="pf-page__note">Taught or performed at an event here. This is not a confirmed current appointment.</p>
              <TileGrid>
                {seenAtEvents.map((person) => (
                  <li key={person.id}>
                    <ProfileTile
                      href={entityHref(person)}
                      name={person.name}
                      meta={ENTITY_LABELS.instructor}
                      photoUrl={person.image_url}
                      initials={initials(person.name)}
                      variant="person"
                    />
                  </li>
                ))}
              </TileGrid>
            </ProfileSection>
          )}
        </div>

        <aside className="pf-page__side" aria-label={`Visiting ${school.name}`}>
          <UpcomingCard
            id="school-upcoming"
            title="Upcoming classes"
            items={upcoming.slice(0, UPCOMING_LIMIT).map(upcomingRowItem)}
            empty={<EmptyNote title="No classes scheduled" text="Nothing on the calendar right now." />}
            moreHref={upcoming.length > UPCOMING_LIMIT ? "/calendar" : undefined}
          />
          {addressQuery && (
            <VenueMapCard
              venueName={school.name}
              streetAddress={school.address ?? null}
              cityLabel={town || null}
              directionsHref={directions}
            />
          )}
          <RefCard id="school-venues" title="Where classes meet" refs={venues} />
          <RefCard id="school-listed-with" title="Listed with" refs={listedWith} />
        </aside>

        {past.length > 0 && (
          <ProfileSection id="school-past" title="Past nights" className="pf-page__past">
            <RowList dense items={past.slice(0, PAST_LIMIT).map(eventRowItem)} />
          </ProfileSection>
        )}
      </div>

      <footer className="pf-page__footer">
        <EntityClaimControl kind="school" entity={school} />
        {metro && (
          <p className="pf-muted">
            <Link className="pf-link" to={entityHref(metro)}>
              More dancing in {metro.name}
            </Link>
          </p>
        )}
      </footer>
    </article>
  );
}
