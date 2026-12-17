// The one rule for public URLs: which segment an event or entity may use, and
// therefore what the canonical URL is. The build (sitemap and prerender) and
// the app both import this file, so a canonical tag can never point at a URL
// the build skips, and the UUID and slug forms of a record agree on one URL.

export const SAFE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isSafeSlug(value) {
  return typeof value === "string" && SAFE_SLUG.test(value);
}

export function isEventId(value) {
  return typeof value === "string" && EVENT_ID.test(value);
}

/**
 * The canonical `/events/*` URL: the slug when it is URL-safe, else the UUID.
 * Null when neither can be routed, so callers omit the canonical instead of
 * pointing it at a page that does not exist.
 */
export function eventPublicPath(event) {
  if (!event || typeof event.id !== "string" || !EVENT_ID.test(event.id)) return null;
  return `/events/${isSafeSlug(event.slug) ? event.slug : event.id}`;
}

/**
 * The canonical path of a publicly listed event: `eventPublicPath` for a row
 * that is approved or carries no status at all. A row whose status the caller
 * surfaced and that is not approved (pending, rejected, cancelled, archived,
 * draft, withdrawn) has no public URL, so the sitemap, the prerenderer and the
 * page's own canonical all agree on excluding it.
 */
export function publicEventPath(event) {
  if (event?.status != null && event.status !== "approved") return null;
  return eventPublicPath(event);
}

/** How long a one-off event stays listed after its start: the app's default 4h duration plus slack. */
const EVENT_LISTING_HOURS = 12;

/**
 * True for a one-off event whose date has passed. A weekly series keeps
 * running from its base row, so it is never past. The build drops past events
 * from the sitemap and the prerender, and the event page marks itself noindex,
 * from this one rule.
 */
export function isPastEvent(event, now = Date.now()) {
  if (event?.recurrence === "weekly") return false;
  const start = Date.parse(event?.event_date ?? "");
  if (!Number.isFinite(start)) return false;
  return start + EVENT_LISTING_HOURS * 60 * 60 * 1000 < now;
}

/** Canonical path for a public entity, or null when its slug is not URL-safe. */
export function entityPublicPath(prefix, slug) {
  if (typeof prefix !== "string" || !prefix || !isSafeSlug(slug)) return null;
  return `/${prefix}/${slug}`;
}

/**
 * A route segment as the canonical segment it duplicates: slugs are stored
 * lowercase, so a differently cased path resolves the same record; an event
 * UUID keeps its case because it is compared as an id.
 */
export function canonicalSlugSegment(value) {
  const source = typeof value === "string" ? value.trim() : "";
  return EVENT_ID.test(source) ? source : source.toLowerCase();
}
