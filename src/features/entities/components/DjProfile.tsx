import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BadgeCheck, Check, Copy, UserRound } from "lucide-react";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../utils/seo";
import { ENTITY_GLYPHS } from "../entityGlyphs";
import { entityExternalLinks } from "../externalLinks";
import { entityLocation } from "../format";
import { useMetros } from "../../metros/hooks/useMetros";
import { formatPerformanceWhen, performancePlace, performanceWhen } from "../djPerformances";
import { useDjPerformances } from "../hooks/useDjPerformances";
import {
  entityHref,
  profileMedia,
  TOP_FRIEND_LABELS,
  topFriendHref,
  type EntityDetail,
  type PublicEntityRef,
  type TopFriend,
} from "../model";
import { socialLinkList, type SocialLinks } from "../socialLinks";
import { EntityEditButton } from "./EntityEditButton";
import { EntityClaimControl } from "../../workspaces/components/public/EntityClaimControl";
import { DjBookingForm } from "./DjBookingForm";
import { DjMusicPlayer } from "./DjMusicPlayer";
import { DjPerformances } from "./DjPerformances";
import { DjResidencies } from "./DjResidencies";
import { ProfileMediaStrip } from "./ProfileMediaStrip";
import { ProfileNext } from "./ProfileShell";
import "./DjProfile.css";

/** The soonest upcoming performance, from the same canonical page the list reads. */
function NextUp({ slug }: { slug: string }) {
  const { data } = useDjPerformances(slug, "upcoming");
  const next = data?.items.map((item) => ({ item, when: performanceWhen(item, "upcoming") })).find((entry) => entry.when);
  if (!next?.when) return null;
  const { day, month, line } = formatPerformanceWhen(next.when, "upcoming");
  return (
    <ProfileNext
      to={entityHref({ kind: "event", slug: next.item.slug })}
      day={day}
      month={month}
      label={`Next up · ${line}`}
      title={next.item.title}
      location={performancePlace(next.item)}
    />
  );
}

function PlaceRow({ place }: { place: PublicEntityRef }) {
  const { metros } = useMetros();
  const where =
    place.kind === "venue"
      ? entityLocation(place, metros)
      : (metros.find((metro) => metro.slug === place.city)?.name ?? place.city?.replace(/-/g, " "));
  return (
    <Link className="profile__place" to={entityHref(place)}>
      <span className="profile__place-copy">
        <strong>{place.name}</strong>
        {where && <span>{where}</span>}
      </span>
      <span className="profile__place-kind">{place.kind === "series" ? "Series" : "Venue"}</span>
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
  const name = extras?.display_name || entity.name;
  const { metros } = useMetros();
  const where = entityLocation(entity, metros);
  useDocumentMeta({
    title: `${name} · DJ${where ? ` in ${where}` : ""}`,
    description:
      extras?.tagline ??
      entity.description ??
      `${name} is a salsa and bachata DJ${where ? ` in ${where}` : ""}. Upcoming performances, residencies and music on Salsa Segura.`,
    canonical: canonicalUrl(entityHref(entity)),
    robots: "index, follow",
    image: entity.image_url ?? extras?.cover_image_url,
  });
  return <DjProfileSurface detail={detail} />;
}

/** The workspace preview shares the public renderer, without SEO or account controls. */
export function DjProfileSurface({ detail, preview = false }: { detail: EntityDetail; preview?: boolean }) {
  const { entity: listing, related } = detail;
  const extras = detail.dj_profile ?? null;
  const entity = extras?.display_name ? { ...listing, name: extras.display_name } : listing;
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const { website, instagram } = entityExternalLinks(entity);
  const { metros } = useMetros();
  const location = entityLocation(entity, metros);
  const styles = related.filter((item) => item.kind === "style");
  // Series and venues from approved, linked events: where the DJ has played, not a claimed schedule.
  const places = [...related.filter((item) => item.kind === "series"), ...related.filter((item) => item.kind === "venue")];
  const residencies = extras?.residencies ?? [];
  const specialties = extras?.specialties ?? [];
  const friends = extras?.top_friends ?? [];
  const musicLinks = extras?.music_links?.length ? extras.music_links : [entity.music_url];
  const contacts = [
    ...(instagram ? [{ label: "Instagram", href: instagram }] : []),
    ...(website ? [{ label: "Website", href: website }] : []),
    ...socialLinkList(extras?.social_links as SocialLinks | undefined),
  ];
  const profileUrl = canonicalUrl(entityHref(entity));

  const bookingOpen = Boolean(extras?.booking_open) && !preview;
  const showPhoto = entity.image_url && entity.image_url !== failedPhoto;
  const cover = extras?.cover_image_url && extras.cover_image_url !== failedCover ? extras.cover_image_url : null;

  return (
    <article className="dj-retro" aria-labelledby="dj-profile-title" data-theme={extras?.theme}
      data-accent={extras?.accent} data-pattern={extras?.pattern} data-header={extras?.panel_header}>
      {/* On the public page the cover runs edge to edge and fades into the page; the workspace preview keeps it in its column. */}
      {cover && (
        <img className={preview ? "dj-retro__cover" : "dj-retro__cover dj-retro__cover--bleed"} src={cover} alt=""
          style={{ objectPosition: extras?.cover_position ?? undefined }} fetchPriority="high" onError={() => setFailedCover(cover)} />
      )}

      {!preview && <nav className="dj-retro__crumb" aria-label="Breadcrumb">
        <Link to="/discover">Directory</Link>
        <span aria-hidden="true">/</span>
        <Link to="/djs">DJs</Link>
      </nav>}

      <div className="dj-retro__columns">
          <header className="dj-retro__panel dj-retro__identity">
            {preview ? <h2 id="dj-profile-title" className="dj-retro__title">{entity.name}</h2> : <h1 id="dj-profile-title" className="dj-retro__title">{entity.name}</h1>}
            <div className="dj-retro__panel-body">
            <div className="dj-retro__who">
              {showPhoto && (
                <img className="dj-retro__photo" src={entity.image_url ?? undefined} alt={`Portrait of ${entity.name}`} style={{ objectPosition: extras?.image_position ?? undefined }} fetchPriority={cover ? undefined : "high"} onError={() => setFailedPhoto(entity.image_url)} />
              )}
              <div className="dj-retro__facts">
                <p className="dj-retro__where">DJ{location ? ` · ${location}` : ""}</p>
                {extras?.claimed && (
                  <p className="dj-retro__claimed"><BadgeCheck size={14} aria-hidden="true" /> Managed by the DJ</p>
                )}
                {!preview && <EntityEditButton kind="dj" id={listing.id} />}
                {specialties.length > 0 && (
                  <ul className="dj-retro__specialties" aria-label="Specialties">
                    {specialties.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                )}
              </div>
            </div>
            {extras?.tagline && <p className="dj-retro__status">{extras.tagline}</p>}
            {extras?.personal_status && <p className="dj-retro__status"><strong>Status:</strong> {extras.personal_status}</p>}
            <NextUp slug={listing.slug} />
            </div>
          </header>
          <DjMusicPlayer key={entity.id} links={musicLinks} />

          <div className="dj-retro__left">
          <section className="dj-retro__panel dj-retro__contact" aria-labelledby="dj-contact">
            <h2 id="dj-contact">Contacting {entity.name}</h2>
            <ul>
              {bookingOpen && (
                <li className="dj-retro__contact-book">
                  <a href="#dj-book">Book This DJ</a>
                </li>
              )}
              <li>
                <a href="#dj-upcoming">Performances</a>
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
          {(location || specialties.length > 0 || residencies.length > 0) && (
            <section className="dj-retro__panel dj-retro__interests" aria-labelledby="dj-details">
              <h2 id="dj-details">Details</h2>
              <dl>
                {location && <div><dt>Based in</dt><dd>{location}</dd></div>}
                {specialties.length > 0 && <div><dt>Specialties</dt><dd>{specialties.join(", ")}</dd></div>}
                {residencies.length > 0 && <div><dt>Residencies</dt><dd>{residencies.map((residency) => (
                  <div key={residency.id}>{residency.venue.name} · {residency.status === "ongoing" ? "Ongoing" : "Former"} · {residency.verified ? "Verified by Salsa Segura" : `Reported by ${entity.name}`}</div>
                ))}</dd></div>}
              </dl>
            </section>
          )}
        </div>

        <div className="dj-retro__right">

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

          <DjPerformances slug={listing.slug} scope="upcoming" name={entity.name} />
          <DjPerformances slug={listing.slug} scope="past" name={entity.name} />

          <DjResidencies residencies={residencies} name={entity.name} />

          {places.length > 0 && (
            <section className="dj-retro__panel" aria-labelledby="dj-places">
              <h2 id="dj-places">Played at</h2>
              <ul className="profile__places">{places.map((place) => <li key={`${place.kind}:${place.id}`}><PlaceRow place={place} /></li>)}</ul>
            </section>
          )}

          {bookingOpen && <DjBookingForm slug={listing.slug} name={entity.name} />}
        </div>
      </div>

      {!preview && <footer className="dj-retro__footer">
        <EntityClaimControl kind="dj" entity={listing} />
      </footer>}
    </article>
  );
}
