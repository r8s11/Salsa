import { useDocumentMeta } from "../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../utils/seo";
import { entityExternalLinks } from "../../model/externalLinks";
import { entityLocation } from "../../model/format";
import { useMetros } from "../../../metros/hooks/useMetros";
import { canonicalEntityHref, entityHref, profileMedia, type EntityDetail } from "../../model";
import { EntityClaimControl } from "../../../workspaces/components/public/EntityClaimControl";
import { EntityDjLinks } from "./EntityDjLinks";
import { EntityEditButton } from "./EntityEditButton";
import { PAST_LIMIT, RelatedGroups } from "./ProfileParts";
import { eventRowItem } from "./profileRowItems";
import CardLabel from "@/components/profile/CardLabel";
import EmptyNote from "@/components/profile/EmptyNote";
import ProfileCard from "@/components/profile/ProfileCard";
import ProfileHero from "@/components/profile/ProfileHero";
import ProfileSection from "@/components/profile/ProfileSection";
import RowList from "@/components/profile/RowList";
import { initials } from "@/shared/utils/initials";
import { shareLabel, shareStatusText, useShareLink } from "@/components/profile/useShareLink";
import { ProfileMediaStrip } from "./ProfileMediaStrip";

/** Venue pages share the other profiles' frame: hero, night rows, side cards, past. */
export function VenueProfile({ detail }: { detail: EntityDetail }) {
  const { entity, upcoming, past, venue_visit_access_note: accessNote } = detail;
  const { website, instagram } = entityExternalLinks(entity);
  const { metros } = useMetros();
  const location = entityLocation(entity, metros);
  const { copied, state: shareState, share } = useShareLink(entityHref(entity), entity.name);
  const canonicalPath = canonicalEntityHref(entity);
  useDocumentMeta({
    title: entity.name,
    description: entity.description ?? `Find venue information and related dance events on Salsa Segura.`,
    canonical: canonicalPath ? canonicalUrl(canonicalPath) : undefined,
    robots: canonicalPath ? "index, follow" : "noindex, follow",
    image: entity.image_url,
  });
  const djs = detail.related.filter((item) => item.kind === "dj");
  const related = detail.related.filter((item) => item.kind !== "dj");
  const socials = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
  ];

  return (
    <article className="pf-page" aria-labelledby="venue-profile-title">
      <ProfileHero
        crumbs={[{ label: "Directory", to: "/discover" }, { label: "Venues", to: "/venues" }]}
        eyebrow="Venue"
        name={entity.name}
        titleId="venue-profile-title"
        tagline={entity.description ?? undefined}
        pills={socials}
        actions={<EntityEditButton kind="venue" id={entity.id} />}
        shareLabel={shareLabel(shareState)}
        shareDone={copied}
        onShare={() => void share()}
        avatar={{
          photoUrl: entity.image_url,
          position: entity.image_position,
          initials: initials(entity.name),
          shape: "rounded",
        }}
      >
        {location && <p className="pf-page__where">{location}</p>}
      </ProfileHero>

      <p className="pf-page__status" role="status" aria-live="polite">
        {shareStatusText(shareState)}
      </p>

      <ProfileMediaStrip items={profileMedia(detail)} label={`Photos from ${entity.name}'s nights`} />

      <div className="pf-page__grid">
        <div className="pf-page__main">
          <ProfileSection id="venue-upcoming" title="Upcoming nights">
            {upcoming.length === 0 ? (
              <EmptyNote title="No upcoming nights" text="Nothing on the calendar right now." />
            ) : (
              <RowList items={upcoming.map(eventRowItem)} />
            )}
          </ProfileSection>
        </div>

        <aside className="pf-page__side" aria-label={`Visiting ${entity.name}`}>
          <ProfileCard as="section" variant="line" labelledBy="venue-access">
            <CardLabel id="venue-access">Visit and access</CardLabel>
            {accessNote ? (
              <>
                <p className="pf-prose">{accessNote}</p>
                <p className="pf-muted">Provided by the venue. Confirm details before you go.</p>
              </>
            ) : (
              <p className="pf-muted">Ask the venue</p>
            )}
          </ProfileCard>
          <EntityDjLinks kind="venue" slug={entity.slug} djs={djs} />
          {related.length > 0 && (
            <ProfileCard as="section" variant="line" labelledBy="venue-related">
              <CardLabel id="venue-related">Listed alongside</CardLabel>
              <RelatedGroups related={related} />
            </ProfileCard>
          )}
        </aside>

        {past.length > 0 && (
          <ProfileSection id="venue-past" title="Past nights" className="pf-page__past">
            <RowList dense items={past.slice(0, PAST_LIMIT).map(eventRowItem)} />
          </ProfileSection>
        )}
      </div>

      <footer className="pf-page__footer">
        {entity.origin === "flyer" && (
          <p className="pf-page__note">
            Added from an event flyer after review. Business details have not been independently verified.
          </p>
        )}
        <EntityClaimControl kind="venue" entity={entity} />
      </footer>
    </article>
  );
}
