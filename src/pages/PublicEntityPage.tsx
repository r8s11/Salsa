import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import NotFoundPage from "./NotFoundPage";
import { resolveSlugRedirect } from "../features/entities/model/slugRedirects";
import { useDocumentMeta } from "../shared/seo/useDocumentMeta";
import { entityMetaDescription, entityMetaTitle, placeLabel } from "../shared/seo/pageMeta.mjs";
import {
  CANONICAL_ORIGIN,
  canonicalUrl,
  generateBreadcrumbStructuredData,
  injectStructuredData,
} from "../utils/seo";
import { buildEntityStructuredData } from "../shared/seo/entityStructuredData.mjs";
import { useEntityDetail } from "../features/entities/hooks/useEntityDetail";
import { InstructorProfile } from "../features/entities/components/profiles/instructor/InstructorProfile";
import { DjProfile } from "../features/entities/components/profiles/dj/DjProfile";
import { SchoolProfile } from "../features/entities/components/profiles/SchoolProfile";
import { VenueProfile } from "../features/entities/components/profiles/VenueProfile";
import { EntityEditButton } from "../features/entities/components/profiles/EntityEditButton";
import { EntityDjLinks } from "../features/entities/components/profiles/EntityDjLinks";
import { RelatedGroups } from "../features/entities/components/profiles/ProfileParts";
import { entityExternalLinks } from "../features/entities/model/externalLinks";
import {
  entityLocation,
  eventDateParts,
  eventNightLabel,
  eventSummaryTimeZone,
  formatEventDate,
  isImminentNight,
} from "../features/entities/model/format";
import { useMetros } from "../features/metros/hooks/useMetros";
import {
  ENTITY_COLLECTIONS,
  ENTITY_DIRECTORY_PATHS,
  ENTITY_LABELS,
  canonicalEntityHref,
  entityHref,
  profileMedia,
  type EntityDetail,
  type EventSummary,
  type PublicEntityKind,
} from "../features/entities/model";
import ActionGrid from "@/components/profile/ActionGrid";
import CardLabel from "@/components/profile/CardLabel";
import ChipList from "@/components/profile/ChipList";
import ProfileCard from "@/components/profile/ProfileCard";
import ProfileHero from "@/components/profile/ProfileHero";
import ProfileSection from "@/components/profile/ProfileSection";
import UpcomingCard from "@/components/profile/UpcomingCard";
import { seriesPattern } from "../features/entities/model/seriesPattern";
import { initials } from "@/shared/utils/initials";
import { shareLabel, shareStatusText, useShareLink } from "@/components/profile/useShareLink";
import { ProfileMediaStrip } from "../features/entities/components/profiles/ProfileMediaStrip";
import { Icon } from "@iconify/react";
import arrowRightUp from "@iconify-icons/solar/arrow-right-up-bold-duotone";
import "./PublicEntityPage.css";

function EventList({
  title,
  events,
  showWhen = false,
}: {
  title: string;
  events: EventSummary[];
  /** Lead each row with how soon it is ("Tonight", "Tomorrow", the weekday). */
  showWhen?: boolean;
}) {
  return (
    <section
      className="public-entity-page__events"
      aria-labelledby={`entity-events-${title.toLowerCase()}`}
    >
      <h2 id={`entity-events-${title.toLowerCase()}`}>{title}</h2>
      {events.length === 0 ? (
        <p className="public-entity-page__empty">No {title.toLowerCase()} events listed.</p>
      ) : (
        <ul>
          {events.map((event) => {
            const zone = eventSummaryTimeZone(event);
            const night = showWhen ? eventNightLabel(event) : null;
            // The label already says which day it is, so an upcoming row only needs the time.
            const when = night
              ? (eventDateParts(event.event_date, zone)?.time ?? "")
              : formatEventDate(event.event_date, zone);
            return (
              <li key={event.id}>
                <Link
                  className="public-entity-page__event"
                  to={entityHref({ kind: "event", slug: event.slug })}
                >
                  {event.image_url && (
                    <img src={event.image_url} alt="" loading="lazy" decoding="async" />
                  )}
                  <span className="public-entity-page__event-copy">
                    <strong>{event.title}</strong>
                    <span className="public-entity-page__event-when">
                      {night && (
                        <span
                          className={`public-entity-page__event-night${
                            isImminentNight(night) ? " public-entity-page__event-night--soon" : ""
                          }`}
                        >
                          {night} ·{" "}
                        </span>
                      )}
                      {when}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The closing invitation the artist and listing pages share. */
function BrowseFooter() {
  return (
    <footer className="public-entity-page__footer">
      <Link className="public-entity-page__browse" to="/discover">
        <span className="public-entity-page__browse-label">
          Discover dance <span className="public-entity-page__browse-accent">communities</span>
        </span>
        <Icon icon={arrowRightUp} width={32} height={32} aria-hidden="true" />
      </Link>
    </footer>
  );
}

/** Public performer/artist page: the shared profile frame with styles, performances and contact. */
function ArtistProfile({ kind, detail }: { kind: PublicEntityKind; detail: EntityDetail }) {
  const { entity, upcoming, past, related } = detail;
  const { metros } = useMetros();
  const { website, instagram } = entityExternalLinks(entity);
  const musicUrl = entity.music_url;
  const location = entityLocation(entity, metros);
  const { copied, state, share } = useShareLink(entityHref(entity), entity.name);

  const categoryLabel = entity.category ?? ENTITY_LABELS[kind];
  const metro = metros.find((m) => m.slug === entity.city);
  const metroName = metro?.name ?? entity.city?.replace(/-/g, " ") ?? "";
  const eyebrow = metroName ? `${categoryLabel} · ${metroName}` : categoryLabel;

  const styles = (entity.specialties ?? []).slice(0, 8);
  const socials = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
    ...(musicUrl ? [{ key: "music", label: "Music", href: musicUrl }] : []),
  ];

  const upcomingItems = upcoming.slice(0, 4).map((event) => {
    const parts = eventDateParts(event.event_date, eventSummaryTimeZone(event));
    const night = eventNightLabel(event);
    return {
      id: event.id,
      href: entityHref({ kind: "event", slug: event.slug }),
      top: parts?.month ?? "",
      day: parts?.day ?? "",
      title: event.title,
      // The date badge already carries month and day, so only the imminent nights are worth spelling out.
      meta: isImminentNight(night)
        ? [night, parts?.time].filter(Boolean).join(" · ")
        : (parts?.time ?? ""),
    };
  });
  const soonest = upcoming[0] ? eventNightLabel(upcoming[0]) : null;
  const upcomingNote = isImminentNight(soonest) ? (soonest ?? "Next 30 days") : "Next 30 days";

  return (
    <article className="pf-page" aria-labelledby="artist-page-title">
      <ProfileHero
        crumbs={[
          { label: "Directory", to: "/discover" },
          { label: "Artists", to: "/artists" },
          { label: entity.name },
        ]}
        eyebrow={eyebrow}
        name={entity.name}
        titleId="artist-page-title"
        tagline={entity.description ?? undefined}
        pills={socials}
        actions={<EntityEditButton kind="artist" id={entity.id} />}
        shareLabel={shareLabel(state)}
        shareDone={copied}
        onShare={share}
        note={
          entity.origin === "flyer"
            ? "Added from an event flyer after review. Business details have not been independently verified."
            : undefined
        }
        avatar={{
          photoUrl: entity.image_url,
          position: entity.image_position,
          initials: initials(entity.name),
          shape: "circle",
        }}
      >
        {location && <p className="pf-page__where">{location}</p>}
      </ProfileHero>

      <p className="pf-page__status" role="status" aria-live="polite">
        {shareStatusText(state)}
      </p>

      <ProfileMediaStrip items={profileMedia(detail)} label={`${entity.name} photos`} />

      <div className="pf-page__grid">
        <div className="pf-page__main">
          {styles.length > 0 && (
            <ProfileSection id="artist-styles" title="Styles & levels">
              <ChipList items={styles.map((s) => ({ id: s, label: s }))} label="Dance styles" />
            </ProfileSection>
          )}
          {upcoming.length === 0 && past.length === 0 ? (
            <p className="public-entity-page__empty">No events listed yet.</p>
          ) : (
            <>
              <EventList title="Upcoming" events={upcoming} showWhen />
              <EventList title="Past" events={past} />
            </>
          )}
        </div>

        <aside className="pf-page__side" aria-label={`${entity.name} shows and contact`}>
          <UpcomingCard
            id="artist-upcoming"
            title="Upcoming shows"
            note={upcomingNote}
            items={upcomingItems}
            empty={<p className="public-entity-page__empty">No upcoming shows.</p>}
            moreHref="/discover"
          />
          {related.length > 0 && (
            <ProfileCard as="section" variant="line" labelledBy="artist-related">
              <CardLabel id="artist-related">Related</CardLabel>
              <RelatedGroups related={related} />
            </ProfileCard>
          )}
          {socials.length > 0 && (
            <ProfileCard as="section" variant="line" labelledBy="artist-contact">
              <CardLabel id="artist-contact">Contact &amp; socials</CardLabel>
              <ActionGrid items={socials} />
            </ProfileCard>
          )}
        </aside>
      </div>

      <BrowseFooter />
    </article>
  );
}

export default function PublicEntityPage({ kind }: { kind: PublicEntityKind }) {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data, isPending, error, refetch } = useEntityDetail(kind, slug);
  const { metros } = useMetros();
  const entity = data?.entity;
  const {
    copied,
    state: shareState,
    share,
  } = useShareLink(entityHref(entity ?? { kind, slug }), entity?.name);
  // A slug that is not URL-safe has no built page, so it gets no canonical.
  const canonicalPath = entity ? canonicalEntityHref(entity) : null;
  // The prerenderer calls the same builders, so the static HTML and the loaded
  // page never disagree on a title or a description.
  useDocumentMeta({
    title: entity
      ? entityMetaTitle({
          name: entity.name,
          kind: ENTITY_LABELS[kind],
          where: placeLabel({ city: entity.city, state: entity.state_region }),
        })
      : ENTITY_LABELS[kind],
    description: entityMetaDescription({
      name: entity?.name,
      where: placeLabel({ city: entity?.city, state: entity?.state_region }),
      description: entity?.description,
    }),
    canonical: canonicalPath ? canonicalUrl(canonicalPath) : undefined,
    robots: canonicalPath ? "index, follow" : "noindex, follow",
    image: entity?.image_url,
  });

  useEffect(() => {
    const id = "entity-profile-data";
    document.getElementById(id)?.remove();
    if (!slug || isPending || error || !data) return;

    const graph = buildEntityStructuredData(data, CANONICAL_ORIGIN);
    if (!graph) return;
    injectStructuredData(JSON.stringify(graph).replace(/</g, "\\u003c"), id);
    return () => document.getElementById(id)?.remove();
  }, [data, error, isPending, kind, slug]);

  useEffect(() => {
    const id = "entity-breadcrumb-data";
    document.getElementById(id)?.remove();
    if (!slug || isPending || error || !data) return;

    const entityName = data.entity?.name;
    if (!entityName) return;

    const entityHref = canonicalEntityHref(data.entity);
    if (!entityHref) return;

    const directoryPath = ENTITY_DIRECTORY_PATHS[kind];
    const directoryLabel = ENTITY_COLLECTIONS[kind];
    const breadcrumbItems = [
      { name: "Home", url: "/" },
      {
        name: directoryLabel.charAt(0).toUpperCase() + directoryLabel.slice(1),
        url: directoryPath,
      },
      { name: entityName, url: entityHref },
    ];
    const breadcrumbData = generateBreadcrumbStructuredData(breadcrumbItems);
    if (!breadcrumbData) return;
    injectStructuredData(breadcrumbData.replace(/</g, "\\u003c"), id);
    return () => document.getElementById(id)?.remove();
  }, [data, error, isPending, kind, slug]);

  if (!slug) return <NotFoundPage />;
  // A renamed entity keeps its backlinks: one permanent hop to the current
  // slug, from an authoritative mapping only (see slugRedirects). A withdrawn
  // entity still 404s, because the target page checks public visibility.
  const redirectedSlug = resolveSlugRedirect(kind, slug);
  if (redirectedSlug) {
    return <Navigate to={entityHref({ kind, slug: redirectedSlug })} replace />;
  }
  if (isPending) {
    return (
      <div className="public-entity-page" role="status">
        Loading {ENTITY_LABELS[kind].toLowerCase()}…
      </div>
    );
  }
  if (error) {
    return (
      <section className="public-entity-page" role="alert">
        <h1>Couldn’t load this {ENTITY_LABELS[kind].toLowerCase()}</h1>
        <p>Check your connection and try again.</p>
        <button
          type="button"
          className="ui-button ui-button--secondary"
          onClick={() => void refetch()}
        >
          Try again
        </button>
      </section>
    );
  }
  if (!data || !entity) return <NotFoundPage />;

  if (kind === "school") return <SchoolProfile detail={data} />;
  if (kind === "instructor") return <InstructorProfile detail={data} />;
  if (kind === "dj") return <DjProfile detail={data} />;
  if (kind === "venue") return <VenueProfile detail={data} />;
  if (kind === "artist") return <ArtistProfile kind={kind} detail={data} />;

  // Computed once: a series' pattern, only when its own dates support it.
  const pattern = kind === "series" ? seriesPattern(data.upcoming.concat(data.past)) : null;
  const { website, instagram } = entityExternalLinks(entity);
  const location = entityLocation(entity, metros);
  const linksDjs = kind === "organizer";
  const related = linksDjs ? data.related.filter((item) => item.kind !== "dj") : data.related;
  const socials = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
  ];

  return (
    <article className="pf-page" aria-labelledby="public-entity-title">
      <ProfileHero
        crumbs={[{ label: "Directory", to: "/discover" }, { label: entity.name }]}
        eyebrow={ENTITY_LABELS[kind]}
        name={entity.name}
        titleId="public-entity-title"
        tagline={entity.description ?? undefined}
        pills={socials}
        actions={<EntityEditButton kind={kind} id={entity.id} />}
        shareLabel={shareLabel(shareState)}
        shareDone={copied}
        onShare={() => void share()}
        note={
          entity.origin === "flyer"
            ? "Added from an event flyer after review. Business details have not been independently verified."
            : undefined
        }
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

      <ProfileMediaStrip items={profileMedia(data)} label={`Photos from ${entity.name}'s nights`} />

      <div className="pf-page__grid">
        <div className="pf-page__main">
          {data.upcoming.length === 0 && data.past.length === 0 ? (
            <p className="public-entity-page__empty">No events listed yet.</p>
          ) : (
            <>
              {kind === "series" && (
                <p className="public-entity-page__pattern">
                  {pattern
                    ? `Repeats: ${pattern.label}`
                    : "The repeating schedule is not confirmed; each listed date is its own event."}
                </p>
              )}
              <EventList title="Upcoming" events={data.upcoming} showWhen />
              <EventList title="Past" events={data.past} />
            </>
          )}
        </div>

        <aside className="pf-page__side" aria-label={`People and places linked to ${entity.name}`}>
          {linksDjs && (
            <EntityDjLinks
              kind={kind}
              slug={entity.slug}
              djs={data.related.filter((item) => item.kind === "dj")}
            />
          )}
          {related.length > 0 && (
            <ProfileCard as="section" variant="line" labelledBy="public-entity-related-title">
              <CardLabel id="public-entity-related-title">Related</CardLabel>
              <RelatedGroups related={related} />
            </ProfileCard>
          )}
        </aside>
      </div>

      <BrowseFooter />
    </article>
  );
}
