import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Copy, UserRound } from "lucide-react";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../utils/seo";
import { ENTITY_GLYPHS } from "../entityGlyphs";
import { entityExternalLinks } from "../externalLinks";
import { entityLocation, eventDateParts, eventSummaryTimeZone, formatEventDate } from "../format";
import {
  entityHref,
  profileMedia,
  TOP_FRIEND_LABELS,
  topFriendHref,
  type EntityDetail,
  type EventSummary,
  type PublicEntityRef,
  type TopFriend,
} from "../model";
import { socialLinkList, type SocialLinks } from "../socialLinks";
import { EntityClaimControl } from "../../workspaces/components/public/EntityClaimControl";
import { DjMusicPlayer } from "./DjMusicPlayer";
import { ProfileMediaStrip } from "./ProfileMediaStrip";
import { ProfileNext, ProfileNight } from "./ProfileShell";
import "./DjProfile.css";

function GigRow({ event }: { event: EventSummary }) {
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

function PlaceRow({ place }: { place: PublicEntityRef }) {
  const where = place.kind === "venue" ? entityLocation(place) : place.city?.replace(/-/g, " ");
  return (
    <Link className="profile__place" to={entityHref(place)}>
      <span className="profile__place-copy">
        <strong>{place.name}</strong>
        {where && <span>{where}</span>}
      </span>
      <span className="profile__place-kind">{place.kind === "series" ? "Residency" : "Venue"}</span>
    </Link>
  );
}

function FriendTile({ friend }: { friend: TopFriend }) {
  const [failed, setFailed] = useState(false);
  const Glyph = friend.kind === "member" ? UserRound : ENTITY_GLYPHS[friend.kind];
  return (
    <Link className="dj-retro__friend" to={topFriendHref(friend)}>
      <span className="dj-retro__rank">#{friend.position}</span>
      <span className="dj-retro__friend-photo">
        {friend.image_url && !failed ? (
          <img src={friend.image_url} alt="" loading="lazy" onError={() => setFailed(true)} />
        ) : (
          <Glyph size={28} aria-hidden="true" />
        )}
      </span>
      <span className="dj-retro__friend-name">{friend.name}</span>
      <span className="dj-retro__friend-kind">{TOP_FRIEND_LABELS[friend.kind]}</span>
    </Link>
  );
}

/** The shareable address, shown as text and copied on request. */
function ProfileUrl({ name, url }: { name: string; url: string }) {
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    let next = "Copy failed";
    try {
      await navigator.clipboard.writeText(url);
      next = "Link copied";
    } catch {
      // Clipboard can be blocked; the address stays visible and selectable.
    }
    window.clearTimeout(timer.current);
    setMessage(next);
    timer.current = window.setTimeout(() => setMessage(""), 2000);
  };
  return (
    <section className="dj-retro__panel dj-retro__url" aria-labelledby="dj-url">
      <h2 id="dj-url">{name}&rsquo;s profile link</h2>
      <p className="dj-retro__address">{url.replace(/^https:\/\//, "")}</p>
      <div className="dj-retro__copy">
        <button type="button" onClick={() => void copy()} data-copied={message === "Link copied" ? "" : undefined}>
          {message === "Link copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          Copy link
        </button>
        <span role="status">{message}</span>
      </div>
    </section>
  );
}

export function DjProfile({ detail }: { detail: EntityDetail }) {
  const { entity, dj_profile: extras } = detail;
  useDocumentMeta({
    title: extras?.display_name || entity.name,
    description: entity.description ?? extras?.tagline ?? `Upcoming gigs, residencies, and venues for ${entity.name} on Salsa Segura.`,
    canonical: canonicalUrl(entityHref(entity)),
    robots: "index, follow",
    image: entity.image_url,
  });
  return <DjProfileSurface detail={detail} />;
}

/** The workspace preview shares the public renderer, without SEO or account controls. */
export function DjProfileSurface({ detail, preview = false }: { detail: EntityDetail; preview?: boolean }) {
  const { entity: listing, upcoming, past, related } = detail;
  const extras = detail.dj_profile ?? null;
  const entity = extras?.display_name ? { ...listing, name: extras.display_name } : listing;
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const { website, instagram } = entityExternalLinks(entity);
  const location = entityLocation(entity);
  const styles = related.filter((item) => item.kind === "style");
  // Residencies (series) lead; venues follow. Both come from approved gigs, so no schedule is claimed.
  const places = [...related.filter((item) => item.kind === "series"), ...related.filter((item) => item.kind === "venue")];
  const specialties = extras?.specialties ?? [];
  const friends = extras?.top_friends ?? [];
  const musicLinks = extras?.music_links?.length ? extras.music_links : [entity.music_url];
  const contacts = [
    ...(instagram ? [{ label: "Instagram", href: instagram }] : []),
    ...(website ? [{ label: "Website", href: website }] : []),
    ...socialLinkList(extras?.social_links as SocialLinks | undefined),
  ];
  const profileUrl = canonicalUrl(entityHref(entity));

  const nextParts = upcoming[0] ? eventDateParts(upcoming[0].event_date, eventSummaryTimeZone(upcoming[0])) : undefined;
  const showPhoto = entity.image_url && entity.image_url !== failedPhoto;
  const cover = extras?.cover_image_url && extras.cover_image_url !== failedCover ? extras.cover_image_url : null;

  return (
    <article className="dj-retro" aria-labelledby="dj-profile-title" data-theme={extras?.theme}
      data-accent={extras?.accent} data-pattern={extras?.pattern} data-header={extras?.panel_header}>
      {!preview && <nav className="dj-retro__crumb" aria-label="Breadcrumb">
        <Link to="/discover">Directory</Link>
        <span aria-hidden="true">/</span>
        <Link to="/djs">DJs</Link>
      </nav>}

      {cover && (
        <img className="dj-retro__cover" src={cover} alt="" fetchPriority="high" onError={() => setFailedCover(cover)} />
      )}

      <div className="dj-retro__columns">
        <div className="dj-retro__left">
          <header className="dj-retro__panel dj-retro__identity">
            {preview ? <h2 id="dj-profile-title" className="dj-retro__title">{entity.name}</h2> : <h1 id="dj-profile-title" className="dj-retro__title">{entity.name}</h1>}
            <div className="dj-retro__who">
              {showPhoto && (
                <img className="dj-retro__photo" src={entity.image_url ?? undefined} alt={`Portrait of ${entity.name}`} fetchPriority={cover ? undefined : "high"} onError={() => setFailedPhoto(entity.image_url)} />
              )}
              <div className="dj-retro__facts">
                <p className="dj-retro__where">DJ{location ? ` · ${location}` : ""}</p>
                {specialties.length > 0 && (
                  <ul className="dj-retro__specialties" aria-label="Specialties">
                    {specialties.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                )}
              </div>
            </div>
            {extras?.tagline && <p className="dj-retro__status">{extras.tagline}</p>}
            {extras?.personal_status && <p className="dj-retro__status"><strong>Status:</strong> {extras.personal_status}</p>}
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
          </header>

          <section className="dj-retro__panel dj-retro__contact" aria-labelledby="dj-contact">
            <h2 id="dj-contact">Contacting {entity.name}</h2>
            <ul>
              <li>
                <a href="#dj-upcoming">Upcoming gigs</a>
              </li>
              {extras?.booking_email && /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(extras.booking_email) && (
                <li><a href={`mailto:${extras.booking_email}`}>Booking email</a></li>
              )}
              {contacts.map((link) => (
                <li key={link.label}>
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label} <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <ProfileUrl name={entity.name} url={profileUrl} />
        </div>

        <div className="dj-retro__right">
          <DjMusicPlayer key={entity.id} links={musicLinks} />

          {(entity.description || styles.length > 0) && (
            <section className="dj-retro__panel dj-retro__about" aria-labelledby="dj-about">
              <h2 id="dj-about">{entity.name}&rsquo;s Blurbs</h2>
              {entity.description && (
                <>
                  <h3>About me</h3>
                  <p>{entity.description}</p>
                </>
              )}
              {styles.length > 0 && (
                <>
                  <h3>Plays for</h3>
                  <ul className="dj-retro__styles" aria-label="Dance styles">
                    {styles.map((style) => (
                      <li key={style.id}>
                        <Link className="style-chip" to={entityHref(style)}>{style.name}</Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}

          {(extras?.influences || extras?.interests) && (
            <section className="dj-retro__panel dj-retro__interests" aria-labelledby="dj-interests">
              <h2 id="dj-interests">{entity.name}&rsquo;s Interests</h2>
              <dl>
                {extras.influences && (
                  <div>
                    <dt>Influences</dt>
                    <dd>{extras.influences}</dd>
                  </div>
                )}
                {extras.interests && (
                  <div>
                    <dt>Interests</dt>
                    <dd>{extras.interests}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {friends.length > 0 && (
            <section className="dj-retro__panel dj-retro__top" aria-labelledby="dj-top">
              <h2 id="dj-top">{entity.name}&rsquo;s Top 7</h2>
              <ol>
                {friends.map((friend) => (
                  <li key={friend.position} value={friend.position}>
                    <FriendTile friend={friend} />
                  </li>
                ))}
              </ol>
            </section>
          )}

          <ProfileMediaStrip items={profileMedia(detail)} label={`Photos from ${entity.name}'s nights`} />

          <section className="dj-retro__panel" aria-labelledby="dj-upcoming-title" id="dj-upcoming">
            <h2 id="dj-upcoming-title">Upcoming gigs</h2>
            {upcoming.length === 0 ? (
              <p className="dj-retro__empty">No upcoming gigs listed yet.</p>
            ) : (
              <ul className="profile__nights">{upcoming.map((event) => <li key={event.id}><GigRow event={event} /></li>)}</ul>
            )}
          </section>

          {past.length > 0 && (
            <section className="dj-retro__panel dj-retro__past" aria-labelledby="dj-past">
              <h2 id="dj-past">Past gigs</h2>
              <ul className="profile__nights">{past.map((event) => <li key={event.id}><GigRow event={event} /></li>)}</ul>
            </section>
          )}

          {places.length > 0 && (
            <section className="dj-retro__panel" aria-labelledby="dj-places">
              <h2 id="dj-places">Venues and residencies</h2>
              <ul className="profile__places">{places.map((place) => <li key={`${place.kind}:${place.id}`}><PlaceRow place={place} /></li>)}</ul>
            </section>
          )}
        </div>
      </div>

      {!preview && <footer className="dj-retro__footer">
        <EntityClaimControl kind="dj" entity={listing} />
      </footer>}
    </article>
  );
}
