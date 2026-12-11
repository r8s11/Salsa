import aliases from "./metroAliases.json" with { type: "json" };
import { buildIcsFeed, MAX_FEED_EVENTS } from "./icsFeed.mjs";
import { normalizeMetroSegment } from "./itineraryMeta.mjs";

const DEFAULT_ORIGIN = "https://www.salsasegura.com";
const CALENDAR_HEADERS = { "Content-Type": "text/calendar; charset=utf-8" };
const PLAIN_HEADERS = { "Content-Type": "text/plain; charset=utf-8" };
const FEED_PATH = /^\/feeds\/([^/]+)\.ics\/?$/;
// Public projection columns only: no host, contact, organizer, artist, gallery
// or submitter fields ever reach the feed writer.
const EVENT_SELECT = "id,slug,title,description,event_type,event_date,location,address,updated_at";
const FEED_TTL_SECONDS = 300;

/** Dependencies are injectable for direct handler tests; only public projections are read. */
export function createIcsFeed({ fetchImpl = globalThis.fetch, env = process.env, logs = null } = {}) {
  const siteUrl = new URL(env.FEED_SITE_ORIGIN || DEFAULT_ORIGIN);
  if (!["http:", "https:"].includes(siteUrl.protocol)) throw new Error("FEED_SITE_ORIGIN must be an HTTP(S) origin");
  const origin = siteUrl.origin;

  async function restRows(pathname, search) {
    const endpoint = new URL(`rest/v1/${pathname}`, `${env.SUPABASE_URL.replace(/\/+$/, "")}/`);
    endpoint.search = search.toString();
    const response = await fetchImpl(endpoint.toString(), {
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` },
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) throw new Error(`${pathname} lookup failed`);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error(`Invalid ${pathname} response`);
    return rows;
  }

  return async function icsFeedHandler(request, context) {
    const fail = async (status, message, error, extra = {}) => {
      context?.error?.(message);
      await logs?.error?.(message, error, extra);
      return { status, headers: { ...PLAIN_HEADERS, "Cache-Control": "no-store" }, body: message };
    };

    let slug;
    try {
      // Azure supplies the original rewritten URL; SWA CLI can retain it only in request.url.
      const original = request.headers.get("x-ms-original-url") ?? request.url;
      const match = FEED_PATH.exec(new URL(original, origin).pathname);
      slug = match ? normalizeMetroSegment(decodeURIComponent(match[1]), aliases) : null;
    } catch {
      slug = null;
    }
    if (!slug) {
      return { status: 404, headers: { ...PLAIN_HEADERS, "Cache-Control": "no-store" }, body: "Feed not found." };
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
      return fail(503, "Missing Supabase runtime settings", new Error("Missing Supabase runtime settings"), { slug });
    }

    let metro;
    try {
      const rows = await restRows(
        "metros",
        new URLSearchParams({ select: "slug,name", status: "eq.active", slug: `eq.${slug}`, limit: "1" })
      );
      metro = rows[0];
      if (!metro || metro.slug !== slug || typeof metro.name !== "string") metro = null;
    } catch (error) {
      return fail(503, "Unable to read the metro directory", error, { slug });
    }
    if (!metro) {
      return { status: 404, headers: { ...PLAIN_HEADERS, "Cache-Control": "no-store" }, body: "Feed not found." };
    }

    let events;
    try {
      events = await restRows(
        "public_events",
        new URLSearchParams({
          select: EVENT_SELECT,
          status: "eq.approved",
          city: `eq.${slug}`,
          "event_date": `gte.${new Date(Date.now() - 24 * 3600_000).toISOString()}`,
          order: "event_date.asc",
          limit: String(MAX_FEED_EVENTS),
        })
      );
    } catch (error) {
      return fail(503, "Unable to read upcoming events", error, { slug });
    }

    try {
      const body = buildIcsFeed({ metro, events, origin });
      return {
        status: 200,
        headers: { ...CALENDAR_HEADERS, "Cache-Control": `public, max-age=${FEED_TTL_SECONDS}` },
        body,
      };
    } catch (error) {
      return fail(503, "Unable to build the calendar feed", error, { slug });
    }
  };
}
