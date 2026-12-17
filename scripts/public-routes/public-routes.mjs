// The one definition of "public route" for the build: sitemap.xml and the
// prerendered HTML both come from buildRouteTable(), so a URL can never be in
// one and missing from the other. Stable routes live in
// src/shared/seo/routeMeta.json; dynamic routes come from the same public
// Supabase contracts the app reads (the public_events projection and the
// public_entity_directory RPC), through the publishable key only.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { entityPublicPath, eventPublicPath, isPastEvent, isSafeSlug } from "../../src/shared/seo/publicPaths.mjs";

export { isPastEvent };

export const CANONICAL_ORIGIN = "https://www.salsasegura.com";

export const routeMeta = JSON.parse(readFileSync(resolve("src/shared/seo/routeMeta.json"), "utf8"));
const helpGuides = JSON.parse(readFileSync(resolve("src/content/help/guides.json"), "utf8")).guides;

/** Public entity kinds: URL prefix (mirrors ENTITY_PATHS in src/features/entities/model/index.ts) and display label. */
export const ENTITY_KINDS = {
  series: { prefix: "series", label: "Series" },
  organizer: { prefix: "o", label: "Organizer" },
  venue: { prefix: "v", label: "Venue" },
  school: { prefix: "s", label: "School" },
  instructor: { prefix: "i", label: "Instructor" },
  artist: { prefix: "a", label: "Artist" },
  dj: { prefix: "dj", label: "DJ" },
  city: { prefix: "cities", label: "City" },
  style: { prefix: "styles", label: "Dance style" },
};

const PAGE_KEYS = ["calendar", "about", "danceProfessionals", "contact", "privacy", "dataDeletion", "communityVoice", "press", "communityLanguage", "practiceTracker", "help", "submit", "lessons"];
/** Least specific first, so a later file wins: the same order Vite applies. */
const ENV_FILES = [".env", ".env.local", ".env.production", ".env.production.local"];
const EVENT_PAGE_SIZE = 200;
const ENTITY_PAGE_SIZE = 100;
const METRO_PAGE_SIZE = 200;
const MAX_EVENTS = 20_000;
const MAX_ENTITIES_PER_KIND = 5_000;
const MAX_METROS = 2_000;

export { isSafeSlug };

/**
 * Canonical event path, shared with the app: the slug when it is URL-safe,
 * else the UUID. Null for rows that cannot be routed, and for any row whose
 * status the caller surfaced and that is not approved (pending, rejected,
 * archived and cancelled never reach the sitemap even if a query returns them).
 */
export function eventPath(event) {
  if (event?.status != null && event.status !== "approved") return null;
  return eventPublicPath(event);
}

/** Public entity path. `status` is absent on the public directory refs, so only an explicit non-active row is dropped. */
export function entityPath(entity) {
  if (entity?.status != null && entity.status !== "active") return null;
  const kind = typeof entity?.kind === "string" && Object.hasOwn(ENTITY_KINDS, entity.kind) ? ENTITY_KINDS[entity.kind] : null;
  return kind ? entityPublicPath(kind.prefix, entity.slug) : null;
}

/**
 * Metro landing pages, one per row of public_active_metros. The view already
 * requires an approved upcoming event, so a metro without events never gets a
 * page: the client shows it noindex and the build leaves it out of the sitemap.
 * Rows with an unroutable slug or no name are skipped rather than guessed.
 */
export function metroRoutes(meta, activeMetros = []) {
  const routes = new Map();
  for (const metro of Array.isArray(activeMetros) ? activeMetros : []) {
    const name = typeof metro?.name === "string" ? metro.name.trim() : "";
    if (!isSafeSlug(metro?.slug) || !name) continue;
    routes.set(`/events/${metro.slug}`, {
      path: `/events/${metro.slug}`,
      type: "metro",
      metro: metro.slug,
      name,
      title: meta.metroHome.title.replace("{city}", name),
      description: meta.metroHome.description.replace("{city}", name),
    });
  }
  return [...routes.values()];
}

/** Event types that make a metro a real classes page. A social or a show does not. */
export const CLASS_EVENT_TYPES = ["class", "workshop"];

/** Event types, mirroring eventTypesOf() in the app: the multi-type list wins, then the single type. */
function eventTypesOf(event) {
  return Array.isArray(event?.event_types) && event.event_types.length
    ? [...new Set(event.event_types)]
    : event?.event_type ? [event.event_type] : [];
}

export function hasClassEvent(event) {
  return eventTypesOf(event).some((type) => CLASS_EVENT_TYPES.includes(type));
}

/**
 * One "/events/<metro>/classes" page per metro that has an approved upcoming
 * class or workshop. A metro with only socials or shows gets no page, so its
 * URL is never indexable; the empty filter canonicalises to the metro page.
 */
export function classRoutes(meta, activeMetros = [], events = []) {
  const metros = new Set((Array.isArray(activeMetros) ? activeMetros : []).map((metro) => metro?.slug));
  const withClasses = new Set(
    (Array.isArray(events) ? events : [])
      .filter((event) => (event?.status == null || event.status === "approved") && hasClassEvent(event))
      .map((event) => event.city)
  );
  return [...withClasses]
    .filter((slug) => metros.has(slug) && isSafeSlug(slug))
    .sort()
    .map((slug) => {
      const name = (activeMetros.find((metro) => metro.slug === slug)?.name ?? "").trim();
      return {
        path: `/events/${slug}/classes`,
        type: "classes",
        metro: slug,
        name,
        title: meta.classesNearMe.title.replace("{city}", name),
        description: meta.classesNearMe.description.replace("{city}", name),
      };
    });
}

/** Stable routes in sitemap order. `type` selects the page renderer; `robots` is only set when not indexable. */
export function publicRoutes(meta, activeMetros = [], events = []) {
  return [
    { ...meta.home, type: "home" },
    ...PAGE_KEYS.map((key) => ({ ...meta[key], type: key === "calendar" ? "calendar" : "page" })),
    ...helpGuides.map(({ slug, title, description }) => ({ path: `/help/${slug}`, title, description, type: "page" })),
    ...metroRoutes(meta, activeMetros),
    ...classRoutes(meta, activeMetros, events),
    ...meta.directories.map((directory) => ({ ...directory, type: "directory" })),
  ];
}

export const isIndexable = (route) => !/noindex/i.test(route.robots ?? "");

/**
 * Every public route, deduplicated by path. Stable routes win over dynamic
 * ones (the app's router resolves a metro name before an event slug), and the
 * first record wins among dynamic ones. `now` is the clock past events are
 * judged against; tests pin it instead of faking global time.
 */
export function buildRouteTable(meta, events = [], entities = [], activeMetros = [], now = Date.now()) {
  const routes = new Map(publicRoutes(meta, activeMetros, events).map((route) => [route.path, route]));
  for (const event of events) {
    const path = eventPath(event);
    if (path && !routes.has(path)) routes.set(path, { path, type: "event", event });
  }
  for (const [path, route] of routes) {
    if (route.type === "event" && isPastEvent(route.event, now)) routes.delete(path);
  }
  for (const entity of entities) {
    const path = entityPath(entity);
    if (path && !routes.has(path)) routes.set(path, { path, type: "entity", entity });
  }
  return [...routes.values()];
}

/**
 * The values of the env files, least specific first. `process.loadEnvFile` keeps
 * a value that is already set, so it cannot apply Vite's precedence: a
 * `.env.local` value would lose to `.env`, and the prerendered HTML would then
 * come from a different Supabase project than the app reads.
 */
export function envFileValues(files = ENV_FILES, dir = process.cwd()) {
  const values = {};
  for (const envFile of files) {
    const path = resolve(dir, envFile);
    if (!existsSync(path)) continue;
    Object.assign(values, parseEnv(readFileSync(path, "utf8")));
  }
  return values;
}

export function loadBuildEnv() {
  Object.assign(process.env, envFileValues());
}

/** Null when Supabase is not configured at all; a half-configured build is an error, not a quiet skip. */
export function supabaseConfig() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
  if (!url && !key) return null;
  if (!url || !key) throw new Error("Set both VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY, or neither.");
  return { url, key };
}

export async function supabaseJson(config, label, pathname, { params, body } = {}) {
  const url = new URL(pathname, config.url);
  if (params) url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: config.key,
      authorization: `Bearer ${config.key}`,
      ...(body && { "content-type": "application/json" }),
    },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`${label} failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
  return response.json();
}

async function fetchAllPages(label, pageSize, maxRows, fetchPage) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await fetchPage(offset);
    if (!Array.isArray(page)) throw new Error(`${label} returned an invalid response.`);
    rows.push(...page);
    if (rows.length > maxRows) throw new Error(`${label} returned more than the ${maxRows}-row build limit.`);
    if (page.length < pageSize) return rows;
  }
}

/** Metros with approved upcoming events — the only metros that get a landing page. */
export function fetchActiveMetros(config) {
  return fetchAllPages("Active metro query", METRO_PAGE_SIZE, MAX_METROS, (offset) =>
    supabaseJson(config, "Active metro query", "/rest/v1/public_active_metros", {
      params: {
        select: "slug,name,upcoming_event_count,next_event_at",
        order: "slug.asc",
        limit: String(METRO_PAGE_SIZE),
        offset: String(offset),
      },
    }),
  );
}

/** Approved events from the public_events projection, in a stable order so pages never skip or repeat rows. */
export function fetchApprovedEvents(config, select) {
  return fetchAllPages("Event query", EVENT_PAGE_SIZE, MAX_EVENTS, (offset) =>
    supabaseJson(config, "Event query", "/rest/v1/public_events", {
      params: {
        select,
        status: "eq.approved",
        order: "event_date.asc,id.asc",
        limit: String(EVENT_PAGE_SIZE),
        offset: String(offset),
      },
    }),
  );
}

/** Every active public entity (all kinds except events) from the public_entity_directory RPC. */
export async function fetchPublicEntities(config) {
  const entities = [];
  for (const kind of Object.keys(ENTITY_KINDS)) {
    entities.push(
      ...(await fetchAllPages(`Entity directory (${kind})`, ENTITY_PAGE_SIZE, MAX_ENTITIES_PER_KIND, (offset) =>
        supabaseJson(config, `Entity directory (${kind})`, "/rest/v1/rpc/public_entity_directory", {
          body: { p_kind: kind, p_limit: ENTITY_PAGE_SIZE, p_offset: offset },
        }),
      )),
    );
  }
  return entities;
}
