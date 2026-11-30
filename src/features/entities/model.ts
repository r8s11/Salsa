export const PUBLIC_ENTITY_KINDS = [
  "event",
  "series",
  "organizer",
  "venue",
  "school",
  "instructor",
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
};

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
  dj: "/dj",
  city: "/cities",
  style: "/styles",
};

export function entityHref(entity: Pick<PublicEntityRef, "kind" | "slug">): string {
  return `${ENTITY_PATHS[entity.kind]}/${encodeURIComponent(entity.slug)}`;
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
  dj: "DJs",
  city: "cities",
  style: "dance styles",
};
