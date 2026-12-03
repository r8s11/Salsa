import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Check, Copy, Share2, Star } from "lucide-react";
import { useAuth } from "../../../../../contexts/useAuth";
import { setAuthReturnDestination } from "../../../../../lib/authReturnDestination";
import { useMyEntityMemberships } from "../../../../workspaces/hooks/useMyEntityMemberships";
import { useDocumentMeta } from "../../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../../utils/seo";
import { entityExternalLinks } from "../../../model/externalLinks";
import { entityLocation } from "../../../model/format";
import { useMetros } from "../../../../metros/hooks/useMetros";
import { fetchDjFollowers, fetchDjVisitCount, fetchMyDjFollowState, setDjFollow, setDjMute, trackDj } from "../../../api/entitiesRepo";
import {
  entityHref,
  profileMedia,
  TOP_FRIEND_LABELS,
  topFriendHref,
  type EntityDetail,
  type DjFollower,
} from "../../../model";
import { socialLinkList, type SocialLinks } from "../../../model/dj/socialLinks";
import { EntityEditButton } from "../EntityEditButton";
import { EntityClaimControl } from "../../../../workspaces/components/public/EntityClaimControl";
import { DjBookingForm } from "./DjBookingForm";
import { DjGuestbook } from "./DjGuestbook";
import { ReportContent } from "./ReportContent";
import { DjMusicPlayer } from "./DjMusicPlayer";
import { DjPastShows, DjUpcoming } from "./DjPerformances";
import { ProfileMediaStrip } from "../ProfileMediaStrip";
import Breadcrumbs from "../../../profile-kit/Breadcrumbs";
import CardLabel from "../../../profile-kit/CardLabel";
import ChipList from "../../../profile-kit/ChipList";
import DjDetails from "../../../profile-kit/DjDetails";
import DjIdentity from "../../../profile-kit/DjIdentity";
import DjMoodCard from "../../../profile-kit/DjMoodCard";
import EmptyBlock from "../../../profile-kit/EmptyBlock";
import EmptyNote from "../../../profile-kit/EmptyNote";
import ProfileCard from "../../../profile-kit/ProfileCard";
import ProfileLinkCard from "../../../profile-kit/ProfileLinkCard";
import ProfileSection from "../../../profile-kit/ProfileSection";
import ProfileTile from "../../../profile-kit/ProfileTile";
import RowList from "../../../profile-kit/RowList";
import TileGrid from "../../../profile-kit/TileGrid";
import { initialsOf } from "../../../profile-kit/profileUtils";
import "./DjProfile.css";

/** The shareable address, shown as text and copied on request. */
function ProfileUrl({ url, onShare }: { url: string; onShare?: () => void }) {
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    let next = "Copy failed";
    try {
      await navigator.clipboard.writeText(url);
      onShare?.();
      next = "Link copied";
    } catch {
      // Clipboard can be blocked; the address stays visible and selectable.
    }
    window.clearTimeout(timer.current);
    setMessage(next);
    timer.current = window.setTimeout(() => setMessage(""), 2000);
  };
  return (
    <>
      <button type="button" className="pf-actions__item" onClick={() => void copy()} data-copied={message === "Link copied" ? "" : undefined}>
        {message === "Link copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        Copy link
      </button>
      <span className="pf-muted" role="status">{message}</span>
    </>
  );
}

/**
 * Follow, share and block actions for the contact panel (design section 3).
 * A blocked member reads `can_follow: false` and gets the same controls as an
 * owner (share only): nothing reveals the block. Block is the member-side mute
 * (design section 5).
 */
function DjContactActions({ djId, name, url, onShare }: { djId: string; name: string; url: string; onShare: () => void }) {
  const { user } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: state } = useQuery({
    queryKey: ["dj-follow-state", djId, user?.id ?? "anonymous"],
    queryFn: () => fetchMyDjFollowState(djId),
    enabled: user !== null,
  });
  const { data: memberships } = useMyEntityMemberships();
  // Team members manage the page from the workspace; the member-side block is not for them.
  const managesPage = memberships?.some((member) => member.kind === "dj" && member.id === djId) ?? false;
  const [busy, setBusy] = useState<"follow" | "mute" | null>(null);
  const [error, setError] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const shareTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shareTimer.current), []);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["dj-follow-state", djId] });
    void queryClient.invalidateQueries({ queryKey: ["dj-followers"] });
  };

  const toggle = async (kind: "follow" | "mute") => {
    if (busy) return;
    setBusy(kind);
    setError("");
    try {
      if (kind === "follow") await setDjFollow(djId, !state?.following);
      else await setDjMute(djId, !state?.muted);
      refresh();
    } catch {
      setError("Couldn't save that. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const flashShare = (message: string) => {
    window.clearTimeout(shareTimer.current);
    setShareMessage(message);
    shareTimer.current = window.setTimeout(() => setShareMessage(""), 2000);
  };

  const share = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${name} · DJ on Salsa Segura`, url });
        onShare();
        return;
      } catch (failure) {
        // A cancelled share sheet is not an error; anything else falls back to copy.
        if (failure instanceof DOMException && failure.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      onShare();
      flashShare("Link copied");
    } catch {
      flashShare("Copy failed");
    }
  };

  return (
    <>
      {!user && (
        <li className="pf-actions__item">
          <Link to="/signin" state={{ from: location.pathname }} onClick={() => setAuthReturnDestination(location.pathname)}>
            Sign in to follow
          </Link>
        </li>
      )}
      {user && state?.can_follow && (
        <li className="pf-actions__item">
          <button type="button" disabled={busy !== null} aria-pressed={state.following} onClick={() => void toggle("follow")}>
            {state.following ? <Check size={14} aria-hidden="true" /> : null}
            {state.following ? "Following" : "Follow"}
          </button>
        </li>
      )}
      <li className="pf-actions__item">
        <button type="button" onClick={() => void share()}>
          <Share2 size={14} aria-hidden="true" /> Share profile
        </button>
      </li>
      {user && <li className="pf-actions__item"><ReportContent kind="dj" id={djId} /></li>}
      {user && state?.can_follow && !managesPage && (
        <li className="pf-actions__item">
          <button type="button" disabled={busy !== null} aria-pressed={state.muted} onClick={() => void toggle("mute")}>
            {state.muted ? "Unblock" : "Block"}
          </button>
        </li>
      )}
      {(error || shareMessage) && <li className="pf-actions__note" role="status">{error || shareMessage}</li>}
    </>
  );
}

const DJ_FOLLOWER_PAGE_SIZE = 24;

/** Follower count plus the public followers, a page at a time. Private followers count but are never named. */
function DjFollowersPanel({ slug, name }: { slug: string; name: string }) {
  const [offset, setOffset] = useState(0);
  const { data, isPending, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ["dj-followers", slug, offset],
    queryFn: () => fetchDjFollowers(slug, DJ_FOLLOWER_PAGE_SIZE, offset),
    enabled: Boolean(slug),
    placeholderData: keepPreviousData,
  });
  if (isPending) return null;
  const total = data?.total ?? 0;
  const items = data?.items ?? [];
  return (
    <ProfileCard as="section" labelledBy="dj-followers">
      <CardLabel id="dj-followers">Followers{!isError && ` · ${total}`}</CardLabel>
      {isError ? (
        <div className="dj-retro__empty" role="alert">
          <p>We couldn&rsquo;t load {name}&rsquo;s followers.</p>
          <button type="button" className="dj-retro__button" onClick={() => void refetch()}>Try again</button>
        </div>
      ) : items.length === 0 ? (
        <p className="dj-retro__empty">{total > 0 ? "No public followers to show yet." : "No followers yet."}</p>
      ) : (
        <>
          <TileGrid twoOnMobile>
            {items.map((follower: DjFollower) => (
              <li key={follower.slug}>
                <ProfileTile href={`/u/${encodeURIComponent(follower.slug)}`} name={follower.name} meta="Member" photoUrl={follower.image_url} />
              </li>
            ))}
          </TileGrid>
          {total > DJ_FOLLOWER_PAGE_SIZE && (
            <nav className="dj-retro__pager" aria-label="Follower pages">
              <button type="button" className="dj-retro__button" disabled={offset === 0 || isPlaceholderData} onClick={() => setOffset(Math.max(0, offset - DJ_FOLLOWER_PAGE_SIZE))}>
                Newer
              </button>
              <span>{offset + 1}–{Math.min(offset + DJ_FOLLOWER_PAGE_SIZE, total)} of {total}</span>
              <button type="button" className="dj-retro__button" disabled={offset + DJ_FOLLOWER_PAGE_SIZE >= total || isPlaceholderData} onClick={() => setOffset(offset + DJ_FOLLOWER_PAGE_SIZE)}>
                Older
              </button>
            </nav>
          )}
        </>
      )}
    </ProfileCard>
  );
}

/** The owner opted in with `show_visit_counter`; hidden listings and failed reads show nothing. */
function DjVisitCounter({ slug }: { slug: string }) {
  const { data } = useQuery({
    queryKey: ["dj-visit-count", slug],
    queryFn: () => fetchDjVisitCount(slug),
    enabled: Boolean(slug),
  });
  if (data === null || data === undefined) return null;
  return (
    <p className="dj-retro__visits">
      <span className="dj-retro__visits-count">{data.toLocaleString("en-US")}</span> {data === 1 ? "visit" : "visits"} · unique visitors per day, approximate
    </p>
  );
}

export function DjProfile({ detail }: { detail: EntityDetail }) {
  const { entity, dj_profile: extras } = detail;
  const name = extras?.display_name || entity.name;
  const { metros } = useMetros();
  const where = entityLocation(entity, metros);
  const lastVisit = useRef<string>(undefined);
  useEffect(() => {
    if (lastVisit.current === entity.slug) return;
    lastVisit.current = entity.slug;
    void trackDj(entity.slug, "visit");
  }, [entity.slug]);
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
  const eventClick = preview ? undefined : () => void trackDj(listing.slug, "event_click");
  const share = () => void trackDj(listing.slug, "share");
  const extras = detail.dj_profile ?? null;
  const entity = extras?.display_name ? { ...listing, name: extras.display_name } : listing;
  const { website, instagram } = entityExternalLinks(entity);
  const { metros } = useMetros();
  const location = entityLocation(entity, metros);
  const styles = related.filter((item) => item.kind === "style");
  // Series and venues from approved, linked events: where the DJ has played, not a claimed schedule.
  const places = [...related.filter((item) => item.kind === "series"), ...related.filter((item) => item.kind === "venue")];
  const residencies = extras?.residencies ?? [];
  const specialties = extras?.specialties ?? [];
  const currentResidencies = residencies.filter(({ status, verified }) => status === "ongoing" && verified);
  const nights = extras?.past_nights_count ?? 0;
  const milestone = nights >= 100 ? 100 : nights >= 50 ? 50 : nights >= 10 ? 10 : null;
  const memberSince = extras?.member_since;
  const records = (extras?.favorite_records ?? []).filter(({ title, artist }) => title.trim() && artist.trim());
  const friends = extras?.top_friends ?? [];
  const musicLinks = extras?.music_links?.length ? extras.music_links : [entity.music_url];
  const contacts = [
    ...(instagram ? [{ key: "instagram", label: "Instagram", href: instagram }] : []),
    ...(website ? [{ key: "website", label: "Website", href: website }] : []),
    ...socialLinkList(extras?.social_links as SocialLinks | undefined).map((link) => ({ ...link, key: link.label })),
  ];
  const profileUrl = canonicalUrl(entityHref(entity));
  const bookingOpen = Boolean(extras?.booking_open) && !preview;
  const community = !preview;
  const grid = useRef<HTMLDivElement>(null);
  const [twoColumns, setTwoColumns] = useState(false);
  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) return;
    // Follow the container query, including in the narrow workspace preview.
    const sync = () => setTwoColumns(getComputedStyle(element).getPropertyValue("--dj-two-columns").trim() === "1");
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const player = <DjMusicPlayer key={entity.id} links={musicLinks} onPlay={preview ? undefined : () => void trackDj(listing.slug, "music_play")} />;

  const details = [
    ...(location ? [{ label: "Based in", value: location }] : []),
    ...(memberSince
      ? [{ label: "Member since", value: <time dateTime={memberSince}>{new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(memberSince))}</time> }]
      : []),
    ...(extras?.currently_listening ? [{ label: "Listening to", value: extras.currently_listening }] : []),
    ...(extras?.influences ? [{ label: "Influences", value: extras.influences }] : []),
    ...(extras?.interests ? [{ label: "Interests", value: extras.interests }] : []),
    ...(records.length > 0
      ? [{ label: "Records", value: <ul className="dj-retro__records">{records.map(({ title, artist, url }, index) => (
          <li key={index}>
            {url && /^https:\/\//i.test(url) ? <a href={url} target="_blank" rel="noopener noreferrer">{title}</a> : <strong>{title}</strong>}
            <span>{artist}</span>
          </li>
        ))}</ul> }]
      : []),
  ];

  return (
    <article className={preview ? "dj-retro djp djp--preview" : "dj-retro djp"} aria-labelledby="dj-profile-title" data-theme={extras?.theme}
      data-accent={extras?.accent} data-pattern={extras?.pattern} data-header={extras?.panel_header}>
      <div className="djp__wrap">
        <Breadcrumbs className="djp__crumbs" items={[{ label: "DJs", to: "/djs" }, { label: entity.name }]} />

        <div className="djp__grid" ref={grid}>
          <div className="djp__col">
            <DjIdentity
              name={entity.name}
              titleId="dj-profile-title"
              headingLevel={preview ? "h2" : "h1"}
              photoUrl={entity.image_url}
              photoPosition={extras?.image_position}
              city={location}
              verified={extras?.claimed}
              tagline={extras?.tagline}
            >
              {listing.linked_profile && (
                <p className="dj-retro__linked">
                  <Link to={listing.linked_profile.kind === "dj"
                    ? `/dj/${listing.linked_profile.slug}`
                    : listing.linked_profile.kind === "instructor"
                      ? `/i/${listing.linked_profile.slug}`
                      : `/a/${listing.linked_profile.slug}`}>
                    Artist profile: {listing.linked_profile.name}
                  </Link>
                </p>
              )}
              {!preview && <EntityEditButton kind="dj" id={listing.id} />}
              {specialties.length > 0 && <ChipList items={specialties.map((item) => ({ label: item }))} label="Specialties" />}
            </DjIdentity>
            {!twoColumns && player}

            <DjMoodCard mood={extras?.personal_status} playing={extras?.currently_listening} />

            <ProfileCard as="section" variant="line" labelledBy="dj-contact">
              <CardLabel id="dj-contact">Contacting {entity.name}</CardLabel>
              <ul className="pf-actions">
                {bookingOpen && (
                  <li className="pf-actions__item pf-actions__book"><a href="#dj-book">Book This DJ</a></li>
                )}
                <li className="pf-actions__item"><a href="#dj-upcoming">Performances</a></li>
                {extras?.booking_email && /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(extras.booking_email) && (
                  <li className="pf-actions__item"><a href={`mailto:${extras.booking_email}`}>Booking email</a></li>
                )}
                {contacts.map((link) => (
                  <li key={link.key} className="pf-actions__item">
                    <a href={link.href} target="_blank" rel="noopener noreferrer">{link.label} <ArrowUpRight size={14} aria-hidden="true" /></a>
                  </li>
                ))}
                {community && <DjContactActions djId={listing.id} name={entity.name} url={profileUrl} onShare={share} />}
              </ul>
            </ProfileCard>

            <ProfileCard as="section" labelledBy="dj-about">
              <h2 id="dj-about" className="djp__card-title">About me</h2>
              {entity.description ? (
                <p className="djp__about">{entity.description}</p>
              ) : (
                <EmptyNote title="No bio yet" text="This DJ hasn't added a bio." />
              )}
              {styles.length > 0 && (
                <ChipList items={styles.map((style) => ({ label: style.name, to: entityHref(style) }))} label="Dance styles" />
              )}
            </ProfileCard>

            <ProfileCard as="section" variant="line" labelledBy="dj-details">
              <CardLabel id="dj-details">Details</CardLabel>
              {(currentResidencies.length > 0 || milestone) && (
                <ul className="dj-retro__specialties" aria-label="DJ badges">
                  {currentResidencies.map(({ id, venue }) => <li key={id}>Resident at {venue.name}</li>)}
                  {milestone && <li>Played {milestone}+ nights</li>}
                </ul>
              )}
              {details.length > 0 && <DjDetails items={details} />}
              {details.length === 0 && currentResidencies.length === 0 && !milestone && <p className="pf-muted djp__none">No details added.</p>}
            </ProfileCard>

            <ProfileLinkCard url={profileUrl}>
              <ProfileUrl url={profileUrl} onShare={preview ? undefined : share} />
              {!preview && extras?.show_visit_counter === true && <DjVisitCounter slug={listing.slug} />}
            </ProfileLinkCard>

            {community && <DjFollowersPanel slug={listing.slug} name={entity.name} />}
          </div>

          <div className="djp__col djp__col--right">
            {twoColumns && player}

            <DjUpcoming slug={listing.slug} name={entity.name} onEventClick={eventClick} />

            <DjPastShows slug={listing.slug} name={entity.name} residencies={residencies} onEventClick={eventClick} />

            <ProfileSection id="dj-top" className="djp__top" title="My Top 7" aside={<span className="pf-muted">My inner circle</span>}>
              {friends.length > 0 ? (
                <TileGrid twoOnMobile>
                  {friends.map((friend) => (
                    <li key={friend.position}>
                      <ProfileTile
                        href={topFriendHref(friend)}
                        rank={friend.position}
                        name={friend.name}
                        meta={TOP_FRIEND_LABELS[friend.kind]}
                        photoUrl={friend.image_url}
                        initials={initialsOf(friend.name)}
                        shape={friend.kind === "venue" || friend.kind === "school" ? "rounded" : "circle"}
                      />
                    </li>
                  ))}
                </TileGrid>
              ) : (
                <EmptyBlock icon={<Star size={20} />} title="Top 7 not chosen yet" text="A DJ's Top 7 features people and places that shape their sound." />
              )}
            </ProfileSection>

            {places.length > 0 && (
              <ProfileSection id="dj-places" title="Played at">
                <RowList
                  items={places.map((place) => ({
                    id: `${place.kind}:${place.id}`,
                    href: entityHref(place),
                    title: place.name,
                    meta: place.kind === "series" ? "Series" : "Venue",
                    when: "",
                    dot: "muted",
                  }))}
                />
              </ProfileSection>
            )}

            {community && <DjGuestbook djId={listing.id} slug={listing.slug} name={entity.name} />}

            <ProfileMediaStrip items={profileMedia(detail)} label={`Photos from ${entity.name}'s nights`} />

            {bookingOpen && <DjBookingForm slug={listing.slug} name={entity.name} />}
          </div>
        </div>

        {!preview && <footer className="dj-retro__footer"><EntityClaimControl kind="dj" entity={listing} /></footer>}
      </div>
    </article>
  );
}
