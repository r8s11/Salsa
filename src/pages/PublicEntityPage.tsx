import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import NotFoundPage from "./NotFoundPage";
import { useDocumentMeta } from "../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../utils/seo";
import { useEntityDetail } from "../features/entities/hooks/useEntityDetail";
import { InstructorProfile } from "../features/entities/components/profiles/instructor/InstructorProfile";
import { DjProfile } from "../features/entities/components/profiles/dj/DjProfile";
import { SchoolProfile } from "../features/entities/components/profiles/SchoolProfile";
import { VenueProfile } from "../features/entities/components/profiles/VenueProfile";
import { EntityEditButton } from "../features/entities/components/profiles/EntityEditButton";
import { EntityDjLinks } from "../features/entities/components/profiles/EntityDjLinks";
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
  ENTITY_LABELS,
  entityHref,
  profileMedia,
  type EntityDetail,
  type EventSummary,
  type PublicEntityKind,
  type PublicEntityRef,
} from "../features/entities/model";
import Breadcrumbs from "../features/entities/profile-kit/Breadcrumbs";
import ProfileEyebrow from "../features/entities/profile-kit/ProfileEyebrow";
import ProfileSection from "../features/entities/profile-kit/ProfileSection";
import ProfileCard from "../features/entities/profile-kit/ProfileCard";
import ChipList from "../features/entities/profile-kit/ChipList";
import UpcomingCard from "../features/entities/profile-kit/UpcomingCard";
import ActionGrid from "../features/entities/profile-kit/ActionGrid";
import { ProfileMediaStrip } from "../features/entities/components/profiles/ProfileMediaStrip";
import MoreLink from "../features/entities/profile-kit/MoreLink";
import { useShareLink } from "../features/entities/profile-kit/useShareLink";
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
            const when = night ? (eventDateParts(event.event_date, zone)?.time ?? "") : formatEventDate(event.event_date, zone);
            return (
              <li key={event.id}>
                <Link
                  className="public-entity-page__event"
                  to={entityHref({ kind: "event", slug: event.slug })}
                >
                  {event.image_url && <img src={event.image_url} alt="" loading="lazy" decoding="async" />}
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

function EntityLinks({ entities }: { entities: PublicEntityRef[] }) {
  return (
    <ul className="public-entity-page__related-list">
      {entities.map((entity) => (
        <li key={`${entity.kind}:${entity.id}`}>
          <Link to={entityHref(entity)}>
            {entity.name}
            <span>{ENTITY_LABELS[entity.kind]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Public performer/artist page: hero, story, styles, performances, and a sidebar of shows, venues and contacts. */
function ArtistProfile({ kind, detail }: { kind: PublicEntityKind; detail: EntityDetail }) {
  const { entity, upcoming, past, related } = detail;
  const { metros } = useMetros();
  const { website, instagram } = entityExternalLinks(entity);
  const musicUrl = entity.music_url;
  const location = entityLocation(entity, metros);
  const { copied, state, share } = useShareLink(entityHref(entity), entity.name);
  const [failedHero, setFailedHero] = useState<string | null>(null);

  const categoryLabel = entity.category ?? ENTITY_LABELS[kind];
  const metro = metros.find((m) => m.slug === entity.city);
  const metroName = metro?.name ?? entity.city?.replace(/-/g, " ") ?? "";
  const eyebrow = metroName ? `${categoryLabel} · ${metroName}` : categoryLabel;

  const styles = (entity.specialties ?? []).slice(0, 8);
  const actions = [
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
      meta: isImminentNight(night) ? [night, parts?.time].filter(Boolean).join(" · ") : (parts?.time ?? ""),
    };
  });
  const soonest = upcoming[0] ? eventNightLabel(upcoming[0]) : null;
  const upcomingNote = isImminentNight(soonest) ? (soonest ?? "Next 30 days") : "Next 30 days";

  return (
    <article className="artist-page" aria-labelledby="artist-page-title">
      {entity.image_url && entity.image_url !== failedHero && (
        <img
          className="artist-page__hero"
          src={entity.image_url}
          alt=""
          fetchPriority="high"
          decoding="async"
          style={{ objectPosition: entity.image_position ?? undefined }}
          onError={() => setFailedHero(entity.image_url ?? null)}
        />
      )}
      <header className="artist-page__intro">
        <Breadcrumbs items={[
          { label: "Directory", to: "/discover" },
          { label: "Artists", to: "/artists" },
          { label: entity.name },
        ]} />
        <ProfileEyebrow text={eyebrow} />
        <h1 id="artist-page-title">{entity.name}</h1>
        <EntityEditButton kind="artist" id={entity.id} />
        <div className="artist-page__actions">
          {actions.map((a) => (
            <a key={a.key} href={a.href} className="artist-page__action" target="_blank" rel="noopener noreferrer">
              {a.label}
            </a>
          ))}
          <button
            type="button"
            className={`artist-page__action artist-page__action--share${copied ? " artist-page__action--done" : ""}`}
            onClick={share}
            disabled={copied}
          >
            {state === "copied" ? "Link copied" : state === "shared" ? "Shared" : "Share"}
          </button>
        </div>
        <p className="artist-page__share-status" role="status" aria-live="polite">
          {state === "failed"
            ? "Sharing failed. Copy the address from the bar instead."
            : state === "copied"
              ? "Link copied."
              : state === "shared"
                ? "Shared."
                : ""}
        </p>
        {entity.description && <p className="artist-page__description">{entity.description}</p>}
        {entity.origin === "flyer" && (
          <p className="artist-page__note">Added from an event flyer after review. Business details have not been independently verified.</p>
        )}
      </header>

      <div className="artist-page__body">
        <div className="artist-page__main">
          <ProfileMediaStrip items={profileMedia(detail)} label={`${entity.name} photos`} />
          {entity.description && (
            <ProfileSection id="artist-our-story" title="Our story">
              <ProfileCard variant="filled" className="artist-page__story">
                {entity.description}
              </ProfileCard>
            </ProfileSection>
          )}
          {styles.length > 0 && (
            <ProfileSection id="artist-styles" title="Styles & levels">
              <ChipList items={styles.map((s) => ({ label: s }))} label="Dance styles" />
            </ProfileSection>
          )}
          <ProfileSection id="artist-performances" title="Performances" aside={<MoreLink to="/discover">Full calendar →</MoreLink>}>
            {upcoming.length === 0 && past.length === 0 ? (
              <p className="artist-page__empty">No events listed yet.</p>
            ) : (
              <>
                <EventList title="Upcoming" events={upcoming} showWhen />
                <EventList title="Past" events={past} />
              </>
            )}
          </ProfileSection>
        </div>

        <aside className="artist-page__aside" aria-label={`${entity.name} shows, places and contact`}>
          <UpcomingCard
            id="artist-upcoming"
            title="Upcoming shows"
            note={upcomingNote}
            items={upcomingItems}
            empty={<p className="artist-page__empty">No upcoming shows.</p>}
            moreHref="/discover"
          />
          {(location || related.length > 0) && (
            <ProfileSection id="artist-where" title="Where they perform">
              {location && <p className="artist-page__location">{location}</p>}
              {related.length > 0 && (
                <>
                  <h3 className="artist-page__related-label">Related</h3>
                  <EntityLinks entities={related} />
                </>
              )}
            </ProfileSection>
          )}
          {actions.length > 0 && (
            <ProfileSection id="artist-contact" title="Contact & socials">
              <ActionGrid items={actions} />
            </ProfileSection>
          )}
        </aside>
      </div>

      <footer className="artist-page__footer">
        <Link className="artist-page__browse" to="/discover">
          <span className="artist-page__browse-label">
            Discover dance <span className="artist-page__browse-accent">communities</span>
          </span>
          <Icon icon={arrowRightUp} width={32} height={32} aria-hidden="true" />
        </Link>
      </footer>
    </article>
  );
}
 
export default function PublicEntityPage({ kind }: { kind: PublicEntityKind }) {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data, isPending, error, refetch } = useEntityDetail(kind, slug);
  const { metros } = useMetros();
  const entity = data?.entity;
  const [failedHero, setFailedHero] = useState<string | null>(null);
  useDocumentMeta({
    title: entity?.name ?? ENTITY_LABELS[kind],
    description:
      entity?.description ??
      `Find ${ENTITY_LABELS[kind].toLowerCase()} information and related dance events on Salsa Segura.`,
    canonical: canonicalUrl(entityHref(entity ?? { kind, slug })),
    robots: entity ? "index, follow" : "noindex, follow",
    image: entity?.image_url,
  });

  if (!slug) return <NotFoundPage />;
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

  const { website, instagram } = entityExternalLinks(entity);
  const location = entityLocation(entity, metros);
  const linksDjs = kind === "organizer";
  const related = linksDjs ? data.related.filter((item) => item.kind !== "dj") : data.related;

  return (
    <article className="public-entity-page" aria-labelledby="public-entity-title">
      {entity.image_url && entity.image_url !== failedHero && (
        <img
          className="public-entity-page__hero"
          src={entity.image_url}
          alt=""
          fetchPriority="high"
          decoding="async"
          onError={() => setFailedHero(entity.image_url ?? null)}
        />
      )}
      <header className="public-entity-page__intro">
        <h1 id="public-entity-title">{entity.name}</h1>
        <EntityEditButton kind={kind} id={entity.id} />
        <p className="public-entity-page__kind">{ENTITY_LABELS[kind]}</p>
        {location && <p className="public-entity-page__location">{location}</p>}
        {entity.description && (
          <p className="public-entity-page__description">{entity.description}</p>
        )}
        {(website || instagram) && (
          <nav
            className="public-entity-page__external"
            aria-label={`${entity.name} external links`}
          >
            {website && (
              <a href={website} target="_blank" rel="noopener noreferrer">
                Website
              </a>
            )}
            {instagram && (
              <a href={instagram} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            )}
          </nav>
        )}
        {entity.origin === "flyer" && (
          <p className="public-entity-page__note">
            Added from an event flyer after review. Business details have not been independently
            verified.
          </p>
        )}
      </header>
      <div className="public-entity-page__body">
        <div className="public-entity-page__event-groups">
          {data.upcoming.length === 0 && data.past.length === 0 ? (
            <p className="public-entity-page__empty">No events listed yet.</p>
          ) : (
            <>
              <EventList title="Upcoming" events={data.upcoming} showWhen />
              <EventList title="Past" events={data.past} />
            </>
          )}
        </div>
        {(related.length > 0 || linksDjs) && (
          <aside className="public-entity-page__related" aria-label={`People and places linked to ${entity.name}`}>
            {linksDjs && <EntityDjLinks kind={kind} slug={entity.slug} djs={data.related.filter((item) => item.kind === "dj")} />}
            {related.length > 0 && (
              <section aria-labelledby="public-entity-related-title">
                <h2 id="public-entity-related-title">Related</h2>
                <EntityLinks entities={related} />
              </section>
            )}
          </aside>
        )}
      </div>
      <footer className="public-entity-page__footer">
        <Link className="public-entity-page__browse" to="/discover">
          <span className="public-entity-page__browse-label">
            Discover dance <span className="public-entity-page__browse-accent">communities</span>
          </span>
          <Icon icon={arrowRightUp} width={32} height={32} aria-hidden="true" />
        </Link>
      </footer>
    </article>
  );
}
