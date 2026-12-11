import type { DjPresentation } from "./dj/djAppearance";
import { isSafeSlug } from "../../../shared/seo/publicPaths.mjs";

export const PUBLIC_ENTITY_KINDS = [
  "event",
  "series",
  "organizer",
  "venue",
  "school",
  "instructor",
  "artist",
  "dj",
  "city",
  "style",
] as const;

export type PublicEntityKind = (typeof PUBLIC_ENTITY_KINDS)[number];

export type PublicEntityRef = {
  kind: PublicEntityKind;
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  /** CSS object-position for the portrait, "x% y%"; null or absent is centred. */
  image_position?: string | null;
  specialties?: string[];
  linked_profile?: {
    kind: "dj" | "instructor" | "artist";
    id: string;
    name: string;
    slug: string;
  } | null;
  city: string | null;
  metro_slug?: string | null;
  borough?: string | null;
  state_region?: string | null;
  country?: string | null;
  address?: string | null;
  website?: string | null;
  instagram?: string | null;
  music_url?: string | null;
  origin?: string | null;
  category?: string | null;
  event_date?: string | null;
};

export type EventSummary = {
  id: string;
  slug: string;
  title: string;
  event_date: string;
  city: string;
  /** The linked venue's IANA zone, when it has one; the rest of the zone rule resolves from `city`. */
  venue_time_zone?: string | null;
  location: string | null;
  image_url: string | null;
};

export type EntityDetail = {
  entity: PublicEntityRef;
  upcoming: EventSummary[];
  past: EventSummary[];
  related: PublicEntityRef[];
  venue_visit_access_note?: string | null;
  /** DJ pages only; absent until the DJ profile migration is applied. */
  dj_profile?: DjProfileExtras | null;
};

export const TOP_FRIEND_KINDS = ["dj", "artist", "instructor", "school", "organizer", "venue", "member"] as const;
export type TopFriendKind = (typeof TOP_FRIEND_KINDS)[number];

/** One Top 7 pick as the public page sees it. Members have no `id`; their slug is the username. */
export type TopFriend = {
  position: number;
  kind: TopFriendKind;
  id?: string;
  name: string;
  slug: string;
  image_url: string | null;
};

/** The signed-in member's relationship to one DJ page (`my_dj_follow_state`). */
export type DjFollowState = {
  following: boolean;
  can_follow: boolean;
  muted: boolean;
};

/** One public follower as the page sees it; the slug is the member's username. */
export type DjFollower = {
  name: string;
  slug: string;
  image_url: string | null;
};

export type DjFollowersPage = {
  /** Counts every follower with an active account, including private profiles. */
  total: number;
  items: DjFollower[];
};

/** One guestbook comment as the public page sees it. Private authors read "A member" with a null slug. */
export type DjGuestbookComment = {
  id: string;
  mine: boolean;
  body: string;
  created_at: string;
  edited_at: string | null;
  author: { kind: "member"; name: string; slug: string | null; image_url: string | null };
};

export type DjGuestbookPage = {
  requires_approval: boolean;
  total: number;
  items: DjGuestbookComment[];
};

/** dj_guestbook_post's answer: a blocked member gets received with stored false. */
export type DjGuestbookPostResult = {
  status: "received" | "rate_limited";
  stored?: boolean;
  comment_id?: string;
  comment_status?: "pending" | "visible";
  retry_after?: number;
};

export type DjProfileExtras = DjPresentation & {
  tagline: string | null;
  cover_image_url: string | null;
  specialties: string[];
  influences: string | null;
  interests: string | null;
  social_links: Record<string, string>;
  music_links: string[];
  top_friends: TopFriend[];
  /** Phase 3: absent until migration 20261201040000 is applied. */
  claimed?: boolean;
  booking_open?: boolean;
  residencies?: DjResidency[];
  member_since?: string | null;
  /** Linked approved past events, capped at the highest badge threshold (100). */
  past_nights_count?: number;
};

/** A residency as the public sees it. `verified` means an administrator checked it. */
export type DjResidency = {
  id: string;
  status: "ongoing" | "former";
  schedule_note: string | null;
  verified: boolean;
  venue: PublicEntityRef;
};

/** One approved event a DJ is linked to through event_djs. */
export type DjPerformance = {
  id: string;
  slug: string;
  title: string;
  /** First occurrence; weekly events repeat from here for the calendar's 12-week window. */
  event_date: string;
  recurrence: "weekly" | null;
  event_types: string[];
  image_url: string | null;
  city: string;
  city_name: string | null;
  sublocation: string | null;
  neighborhood: string | null;
  location: string | null;
  venue_time_zone: string | null;
  venue: { name: string; slug: string; city: string | null } | null;
};

export type DjPerformancePage = {
  scope: "upcoming" | "past";
  total: number;
  limit: number;
  offset: number;
  items: DjPerformance[];
};

export type DjDirectoryItem = PublicEntityRef & {
  kind: "dj";
  display_name: string | null;
  claimed: boolean;
  genres: string[];
  next_gig: DjPerformance | null;
};

export type DjDirectoryPage = { total: number; limit: number; offset: number; items: DjDirectoryItem[] };

/** A DJ who reports a residency at a venue, as the venue page lists them. */
export type VenueResidentDj = PublicEntityRef & {
  display_name: string | null;
  status: "ongoing" | "former";
  schedule_note: string | null;
  verified: boolean;
};

export const TOP_FRIEND_LABELS: Record<TopFriendKind, string> = {
  dj: "DJ",
  artist: "Artist",
  instructor: "Instructor",
  school: "School",
  organizer: "Organizer",
  venue: "Venue",
  member: "Member",
};

export function topFriendHref(friend: Pick<TopFriend, "kind" | "slug">): string {
  return friend.kind === "member" ? `/u/${encodeURIComponent(friend.slug)}` : entityHref({ kind: friend.kind, slug: friend.slug });
}

export type PublicEventEntities = {
  venue: PublicEntityRef | null;
  organizer: PublicEntityRef | null;
  school: PublicEntityRef | null;
  instructors: PublicEntityRef[];
  artists?: PublicEntityRef[];
  djs: PublicEntityRef[];
  schools: PublicEntityRef[];
  series: PublicEntityRef | null;
  city: PublicEntityRef | null;
  styles: PublicEntityRef[];
};

export const ENTITY_LABELS: Record<PublicEntityKind, string> = {
  event: "Event",
  series: "Series",
  organizer: "Organizer",
  venue: "Venue",
  school: "School",
  instructor: "Instructor",
  artist: "Artist",
  dj: "DJ",
  city: "City",
  style: "Dance style",
};

const ENTITY_PATHS: Record<PublicEntityKind, string> = {
  event: "/events",
  series: "/series",
  organizer: "/o",
  venue: "/v",
  school: "/s",
  instructor: "/i",
  artist: "/a",
  dj: "/dj",
  city: "/cities",
  style: "/styles",
};

export function entityHref(entity: Pick<PublicEntityRef, "kind" | "slug">): string {
  return `${ENTITY_PATHS[entity.kind]}/${encodeURIComponent(entity.slug)}`;
}

/**
 * The one canonical URL for a public entity, or null when its slug is not
 * URL-safe: the build skips such a page, so a canonical must not point at it.
 */
export function canonicalEntityHref(entity: Pick<PublicEntityRef, "kind" | "slug">): string | null {
  if (!isSafeSlug(entity.slug)) return null;
  return entityHref(entity);
}

/** The other profile an entity is paired with (a DJ and their artist identity). */
export function linkedProfileHref(linked: NonNullable<PublicEntityRef["linked_profile"]>): string {
  return entityHref(linked);
}

export type ProfileMedia = { src: string; alt: string; to?: string };

const STRIP_LIMIT = 5;

/**
 * Flyers from the entity's own nights, newest-upcoming first, one tile per distinct
 * image. The entity photo is left out: it already fills the hero.
 */
export function profileMedia({ entity, upcoming, past }: EntityDetail): ProfileMedia[] {
  const seen = new Set<string>(entity.image_url ? [entity.image_url] : []);
  const media: ProfileMedia[] = [];
  for (const event of [...upcoming, ...past]) {
    if (!event.image_url || seen.has(event.image_url)) continue;
    seen.add(event.image_url);
    media.push({ src: event.image_url, alt: `${event.title} flyer`, to: entityHref({ kind: "event", slug: event.slug }) });
    if (media.length === STRIP_LIMIT) break;
  }
  return media;
}
export const ENTITY_DIRECTORY_PATHS: Record<PublicEntityKind, string> = {
  event: "/calendar",
  series: "/series",
  organizer: "/organizers",
  venue: "/venues",
  school: "/schools",
  instructor: "/instructors",
  artist: "/artists",
  dj: "/djs",
  city: "/cities",
  style: "/styles",
};

export const ENTITY_COLLECTIONS: Record<PublicEntityKind, string> = {
  event: "events",
  series: "series",
  organizer: "organizers",
  venue: "venues",
  school: "schools",
  instructor: "instructors",
  artist: "artists",
  dj: "DJs",
  city: "cities",
  style: "dance styles",
};
