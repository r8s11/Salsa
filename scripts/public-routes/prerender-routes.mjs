// Build-time prerender of every public route in the sitemap. Each route gets
// dist/<path>/index.html: the built shell with that route's own title,
// description, canonical, robots and social tags, plus real page content
// inside #app. Static hosts (Azure Static Web Apps, nginx `try_files $uri
// $uri/index.html`) serve these route indexes before the SPA fallback, so
// crawlers and link-preview bots read the route's own HTML without JavaScript.
// With JavaScript, React's createRoot replaces the contents of #app, so the
// static markup is only what loads first.
//
// The homepage is prerendered too. It remains the SPA fallback; private and
// unknown paths contain no private data in their static response and resolve
// through the existing client router. The <noscript> guide is kept on every
// route, minus the intro that #app supplies.
//
// Content comes from the same public Supabase contracts as the app (the
// public_events projection, public_entity_directory and public_entity_detail)
// via the publishable key, fetched once per build. The pages are a snapshot:
// an event added, edited or removed after the build appears only after the
// next build, until the app loads and fetches live data. Rebuild on a
// schedule (or on event approval) to bound that staleness. If Supabase is
// configured and any fetch fails, the build fails; without any configuration
// only the stable routes are prerendered.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildEntityStructuredData } from "../../src/shared/seo/entityStructuredData.mjs";
import { profileMedia } from "../../src/features/entities/model/profileMedia.mjs";
import { buildVisitorPlan } from "../../src/features/itineraries/model/visitorPlan.mjs";
import metroTimeZones from "../../api/src/lib/metroTimeZones.json" with { type: "json" };
import { eventStructuredDataScript } from "../../src/shared/seo/eventStructuredData.mjs";
import { eventPageHead } from "../../src/shared/seo/eventPageMeta.mjs";
import { buildEventAnswers } from "../../src/shared/seo/eventAnswers.mjs";
import {
  entityMetaDescription,
  entityMetaTitle,
  placeLabel,
} from "../../src/shared/seo/pageMeta.mjs";
import { renderDjSleeve, SLEEVE_HEIGHT, SLEEVE_WIDTH } from "../dj-share-sleeve.mjs";
import {
  CANONICAL_ORIGIN,
  ENTITY_KINDS,
  buildRouteTable,
  entityPath,
  eventPath,
  fetchActiveMetros,
  fetchApprovedEvents,
  fetchPublicEntities,
  hasClassEvent,
  loadBuildEnv,
  routeMeta,
  supabaseConfig,
  supabaseJson,
} from "./public-routes.mjs";

const TIME_ZONE = "America/New_York";
const LIST_LIMIT = 50;
const PAST_LIMIT = 10;
const DETAIL_CONCURRENCY = 8;
const DESCRIPTION_LIMIT = 300;
const EVENT_FIELDS = [
  "id",
  "slug",
  "title",
  "description",
  "event_type",
  "event_types",
  "event_date",
  "location",
  "address",
  "city",
  "host",
  "price_type",
  "price_amount",
  "rsvp_link",
  "image_url",
  "image_urls",
  "poster_image_url",
  "public_entities",
  "recurrence",
].join(",");
const EVENT_TYPE_LABELS = {
  social: "Social",
  class: "Class",
  workshop: "Workshop",
  live_music: "Live Music",
  concert: "Concert",
};

const shortWhen = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const fullWhen = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  dateStyle: "full",
  timeStyle: "short",
});
const asOfDay = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  month: "long",
  day: "numeric",
  year: "numeric",
});

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

/** JSON for an inline <script>: no character in the output can close the tag or start a comment. */
const jsonLd = (value) =>
  JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`
  );

const text = (value) => (typeof value === "string" ? value.trim() : "");

/** Only http(s) URLs may become links or image sources; user-supplied javascript:/data: values are dropped. */
function httpUrl(value) {
  try {
    const url = new URL(text(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

const paragraphs = (value) =>
  text(value)
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph.trim()).replace(/\n/g, "<br>")}</p>`)
    .join("");

function metaDescription(value, fallback) {
  const flat = text(value).replace(/\s+/g, " ");
  if (!flat) return fallback;
  return flat.length <= DESCRIPTION_LIMIT
    ? flat
    : `${flat.slice(0, DESCRIPTION_LIMIT).replace(/\s+\S*$/, "")}…`;
}

const hasDate = (value) => typeof value === "string" && Number.isFinite(Date.parse(value));
const usableEvent = (event) =>
  Boolean(eventPath(event) && text(event.title) && hasDate(event.event_date));
const byName = (a, b) => text(a.name).localeCompare(text(b.name));
const link = (href, label) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
const section = (heading, items) =>
  items.length
    ? `<h2>${escapeHtml(heading)}</h2><ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`
    : "";

function eventItem(event) {
  const place = text(event.location) ? ` · ${escapeHtml(text(event.location))}` : "";
  return `${link(eventPath(event), event.title)} · <time datetime="${escapeHtml(event.event_date)}">${escapeHtml(shortWhen.format(new Date(event.event_date)))}</time>${place}`;
}

const eventItems = (events, limit = LIST_LIMIT) =>
  events.filter(usableEvent).slice(0, limit).map(eventItem);

/** A linked name when the reference is routable, plain text otherwise. */
function refLink(ref) {
  if (!text(ref?.name)) return "";
  const path = entityPath(ref);
  return path ? link(path, ref.name) : escapeHtml(ref.name);
}

const refLinks = (refs) =>
  (Array.isArray(refs) ? refs : []).map(refLink).filter(Boolean).join(", ");

function locationLine(entity) {
  return [
    text(entity.address),
    text(entity.city).replace(/-/g, " "),
    text(entity.state_region),
    text(entity.country),
  ]
    .filter(Boolean)
    .join(", ");
}

const pageMain = (heading, ...parts) =>
  `<main style="max-width: 960px; margin: 0 auto; padding: 32px"><h1>${escapeHtml(heading)}</h1>${parts.join("")}</main>`;

const asOfNote = (data) =>
  data.loaded
    ? `<p>Details as of ${escapeHtml(asOfDay.format(data.builtAt))}. Current details load when JavaScript is enabled.</p>`
    : "";

/**
 * A crawlable text summary for a venue page: what it is, its public place,
 * the next approved events, and a map and city link. Only recorded facts
 * appear; a missing address, accessibility note or transit note stays absent.
 */
function venueSummary(entity, upcoming) {
  const name = escapeHtml(text(entity.name) || "This venue");
  // "New York City, NY": no street or country in the prose; the map query keeps the full address.
  const place = placeLabel({ city: entity.city, state: entity.state_region });
  const next = (Array.isArray(upcoming) ? upcoming : []).filter(usableEvent).slice(0, 3);
  const mapQuery = [text(entity.name), text(entity.address), text(entity.city).replace(/-/g, " "), text(entity.state_region)].filter(Boolean).join(", ");
  const map = mapQuery
    ? link(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`, "Open in maps")
    : "";
  const city = text(entity.city) ? link(`/events/${entity.city}`, `${text(entity.city).replace(/-/g, " ")} events`) : "";
  return `<p>${name} is a dance venue${place ? ` at ${escapeHtml(place)}` : ""}.${next.length ? ` Next approved nights: ${next.map(eventItem).join("; ")}.` : " No approved upcoming nights are listed right now."}</p>${map || city ? `<p>${[map, city].filter(Boolean).join(" · ")}</p>` : ""}`;
}

/**
 * A two-day suggestion for a visitor, from approved upcoming events only.
 * Labelled as a suggestion with its generation date; the live calendar stays
 * authoritative. Walking or transit notes appear only when the record carries
 * an address, never as an invented distance.
 */
function visitorPlanSection(route, data) {
  if (!data.loaded) return "";
  // Same zone rule as the app's itinerary: the metro's zone, else Eastern.
  const zone = metroTimeZones[route.metro] ?? "America/New_York";
  const plan = buildVisitorPlan(
    upcomingEvents(data, (event) => event.city === route.metro),
    Temporal.Instant.from(data.builtAt.toISOString()).toZonedDateTimeISO(zone)
  );
  const days = plan.days.map((day) => {
    const stops = day.stops.map(
      (stop) =>
        `<li><strong>${escapeHtml(stop.timeLabel)}</strong> · ${link(eventPath({ id: stop.id }), stop.title)}${stop.venue ? ` · ${escapeHtml(stop.venue)}` : ""}${stop.priceNote ? ` · ${escapeHtml(stop.priceNote)}` : ""}</li>`
    );
    return `<h3>${escapeHtml(day.label)}</h3>${
      stops.length ? `<ul>${stops.join("")}</ul>` : "<p>No approved events listed yet.</p>"
    }`;
  });
  return `<section><h2>48 hours in ${escapeHtml(route.name)}</h2><p>A suggestion of what is on over the next two days, made from approved listings. The ${link(`/calendar?city=${route.metro}`, "live calendar")} is authoritative and may change after this page was built.</p><p>Generated for ${escapeHtml(asOfDay.format(data.builtAt))}.</p>${days.join("")}</section>`;
}

function exploreLinks(data) {
  const metros = routeMeta.prerenderedMetros.map((metro) =>
    link(`/events/${metro.slug}`, `${metro.name} salsa & bachata events`)
  );
  return section("Explore", [
    link("/calendar", "Dance event calendar"),
    ...metros,
    link("/discover", "Discover dance communities"),
  ]);
}

function upcomingEvents(data, filter = () => true) {
  return data.events.filter(
    (event) =>
      usableEvent(event) && Date.parse(event.event_date) >= data.builtAt.getTime() && filter(event)
  );
}

function eventPage(event, data) {
  if (!usableEvent(event))
    throw new Error(`Prerender: event ${event.id} has no title or a missing/invalid event_date.`);
  const path = eventPath(event);
  const related = event.public_entities ?? {};
  const when = new Date(event.event_date);
  const venue = text(related.venue?.name)
    ? refLink(related.venue)
    : escapeHtml(text(event.location));
  const host = text(related.organizer?.name)
    ? refLink(related.organizer)
    : escapeHtml(text(event.host));
  const types = [...new Set(event.event_types?.length ? event.event_types : [event.event_type])]
    .filter((type) => Object.hasOwn(EVENT_TYPE_LABELS, type))
    .map((type) => EVENT_TYPE_LABELS[type]);
  const price =
    event.price_type === "free"
      ? "Free"
      : event.price_type === "paid" && typeof event.price_amount === "number"
        ? `$${Number.isInteger(event.price_amount) ? event.price_amount : event.price_amount.toFixed(2)}`
        : "";
  const rsvp = httpUrl(event.rsvp_link);
  // Only links that resolve to a published target: the metro landing exists in
  // the index while the city has approved upcoming events, and the next event
  // is an approved, still-future night in the same city.
  const activeMetro = data.metros.find((metro) => metro.slug === event.city);
  const nextEvent = data.events
    .filter(
      (candidate) =>
        usableEvent(candidate) &&
        candidate.id !== event.id &&
        candidate.city === event.city &&
        Date.parse(candidate.event_date) >
          Math.max(Date.parse(event.event_date), data.builtAt.getTime())
    )
    .sort((a, b) => Date.parse(a.event_date) - Date.parse(b.event_date))[0];
  const facts = [
    [
      "When",
      `<time datetime="${escapeHtml(event.event_date)}">${escapeHtml(fullWhen.format(when))}</time>`,
    ],
    ["Type", escapeHtml(types.join(", "))],
    ["Where", [venue, escapeHtml(text(event.address))].filter(Boolean).join(", ")],
    ["City", refLink(related.city)],
    [
      "City calendar",
      activeMetro ? link(`/events/${event.city}`, `${activeMetro.name} events`) : "",
    ],
    ["Next event", nextEvent ? eventItem(nextEvent) : ""],
    ["Hosted by", host],
    ["Price", escapeHtml(price)],
    ["Series", refLink(related.series)],
    ["Schools", refLinks(related.schools?.length ? related.schools : [related.school])],
    ["Instructors", refLinks(related.instructors)],
    ["DJs", refLinks(related.djs)],
    ["Dance styles", refLinks(related.styles)],
  ].filter(([, value]) => value);
  const backLink = `<p>${link("/calendar", "Back to the dance calendar")}</p>`;
  // The same head the client page builds, so title, description, canonical,
  // robots and social image agree between the static HTML and the loaded page.
  const head = eventPageHead(event, { now: data.builtAt.getTime() });
  const answers = buildEventAnswers(event)
    .filter((answer) => answer.id !== "what")
    .map((answer) => `<li>${escapeHtml(answer.question)} ${escapeHtml(answer.answer)}</li>`);
  // The prerendered page keeps its published content; only a page the index
  // should not hold (past one-off, unroutable) says so in its robots tag.
  const robots = head.robots === "index, follow" ? undefined : head.robots;
  return {
    path,
    robots,
    title: head.title,
    description: head.description,
    imageAlt: event.title,
    image: head.image,
    eventJsonLd: eventStructuredDataScript(event, path),
    body: pageMain(
      event.title,
      `<ul>${facts.map(([label, value]) => `<li>${label}: ${value}</li>`).join("")}</ul>`,
      paragraphs(event.description),
      section("What this page answers", answers),
      rsvp
        ? `<p><a href="${escapeHtml(rsvp)}" rel="nofollow noopener noreferrer">RSVP or get tickets</a></p>`
        : "",
      asOfNote(data),
      backLink
    ),
  };
}

function residencyItems(profile) {
  return (Array.isArray(profile?.residencies) ? profile.residencies : [])
    .filter((item) => entityPath(item?.venue) && text(item.venue.name))
    .map(
      (item) =>
        `${refLink(item.venue)} · ${item.status === "ongoing" ? "Ongoing" : "Former"}${text(item.schedule_note) ? ` · ${escapeHtml(text(item.schedule_note))}` : ""} · ${item.verified ? "Verified by Salsa Segura" : "Reported by the DJ"}`
    );
}

/**
 * A profile's flyer gallery as crawlable `<img>` links. Only the public
 * detail's own upcoming/past events are used, so unapproved media cannot
 * appear; each image gets the same caption the app shows.
 */
function gallerySection(detail) {
  const media = profileMedia(detail);
  if (media.length === 0) return "";
  const rows = media.map((item) => {
    const img = `<img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}" width="800" height="600" loading="lazy" decoding="async">`;
    return item.to ? `<a href="${escapeHtml(item.to)}">${img}</a>` : img;
  });
  return section("Photos", rows);
}

function entityPage(route, detail, data) {
  const { entity, upcoming, past, related } = detail;
  const kind = ENTITY_KINDS[entity.kind];
  const website = httpUrl(entity.website);
  const where = locationLine(entity);
  const dj = entity.kind === "dj" ? (detail.dj_profile ?? null) : null;
  const name = text(dj?.display_name) || entity.name;
  const sleeve =
    entity.kind === "dj"
      ? {
          id: entity.id,
          name,
          photos: [httpUrl(entity.image_url), httpUrl(dj?.cover_image_url)].filter(Boolean),
        }
      : null;
  const directory = routeMeta.directories.find((item) => item.kind === entity.kind);
  const items = (events, limit) =>
    (Array.isArray(events) ? events : []).filter(usableEvent).slice(0, limit).map(eventItem);
  const structuredData = buildEntityStructuredData(detail, CANONICAL_ORIGIN);
  return {
    path: route.path,
    title: entityMetaTitle({
      name,
      kind: kind.label,
      where: placeLabel({ city: entity.city, state: entity.state_region }),
    }),
    description: entityMetaDescription({
      name,
      where: placeLabel({ city: entity.city, state: entity.state_region }),
      description: text(dj?.tagline) || entity.description,
    }),
    image: sleeve ? `${CANONICAL_ORIGIN}${route.path}/share.jpg` : httpUrl(entity.image_url),
    ...(sleeve && { sleeve }),
    ...(structuredData && { profileJsonLd: jsonLd(structuredData) }),
    body: pageMain(
      name,
      `<p>${escapeHtml(kind.label)}${where ? ` · ${escapeHtml(where)}` : ""}</p>`,
      text(dj?.tagline) ? `<p>${escapeHtml(text(dj.tagline))}</p>` : "",
      entity.kind === "venue" ? venueSummary(entity, upcoming) : "",
      paragraphs(entity.description),
      website
        ? `<p><a href="${escapeHtml(website)}" rel="noopener noreferrer">Website</a></p>`
        : "",
      section(
        entity.kind === "dj" ? "Upcoming performances" : "Upcoming events",
        items(upcoming, LIST_LIMIT)
      ),
      section(entity.kind === "dj" ? "Past performances" : "Past events", items(past, PAST_LIMIT)),
      // The same gallery the profile shows, as plain linked images: an
      // anonymous crawler reaches each approved flyer and its event page.
      gallerySection(detail),
      section("Residencies", residencyItems(dj)),
      section(
        "Related",
        (Array.isArray(related) ? related : [])
          .filter((ref) => entityPath(ref) && text(ref.name))
          .slice(0, LIST_LIMIT)
          .map((ref) => `${refLink(ref)} · ${escapeHtml(ENTITY_KINDS[ref.kind].label)}`)
      ),
      directory ? `<p>${link(directory.path, directory.title)}</p>` : "",
      asOfNote(data)
    ),
  };
}

function stablePage(route, data) {
  const base = {
    path: route.path,
    title: route.title,
    description: route.description,
    robots: route.robots,
  };
  switch (route.type) {
    case "home":
    case "calendar":
      return {
        ...base,
        body: pageMain(
          route.title,
          `<p>${escapeHtml(route.description)}</p>`,
          section("Upcoming events", data.loaded ? eventItems(upcomingEvents(data)) : []),
          asOfNote(data),
          exploreLinks(data)
        ),
      };
    case "classes": {
      const classes = data.loaded
        ? upcomingEvents(
            data,
            (event) => event.city === route.metro && hasClassEvent(event)
          )
        : [];
      const items = classes.map((event) => {
        const type = [...new Set(event.event_types?.length ? event.event_types : [event.event_type])]
          .filter((value) => Object.hasOwn(EVENT_TYPE_LABELS, value))
          .map((value) => EVENT_TYPE_LABELS[value])
          .join(", ");
        const venue = text(event.location) ? ` · ${escapeHtml(text(event.location))}` : "";
        const level = text(event.level) ? ` · ${escapeHtml(text(event.level))}` : "";
        return `${link(eventPath(event), event.title)} · <time datetime="${escapeHtml(event.event_date)}">${escapeHtml(shortWhen.format(new Date(event.event_date)))}</time>${type ? ` · ${escapeHtml(type)}` : ""}${level}${venue}`;
      });
      return {
        ...base,
        body: pageMain(
          route.title,
          `<p>${escapeHtml(route.description)}</p>`,
          data.loaded && !items.length
            ? `<p>No upcoming ${escapeHtml(route.name)} classes are listed right now.</p>`
            : section("Upcoming classes and workshops", items),
          `<p>${link(`/events/${route.metro}`, `All ${escapeHtml(route.name)} events`)} · ${link("/calendar", "Dance calendar")}</p>`,
          asOfNote(data)
        ),
      };
    }
    case "metro": {
      const events = data.loaded
        ? eventItems(upcomingEvents(data, (event) => event.city === route.metro))
        : [];
      const visit = routeMeta.prerenderedMetros.find(({ slug }) => slug === route.metro);
      return {
        ...base,
        body: pageMain(
          route.title,
          `<p>${escapeHtml(route.description)}</p>`,
          visit
            ? `<section><h2>Visiting ${escapeHtml(route.name)}?</h2>${paragraphs(visit.visitArea)}${paragraphs(routeMeta.metroVisitAdvice)}<p>${link(`/calendar?city=${route.metro}`, `Open the ${route.name} calendar`)}</p></section>`
            : "",
          visitorPlanSection(route, data),
          data.loaded && !events.length
            ? `<p>No upcoming ${escapeHtml(route.name)} events are listed right now.</p>`
            : section("Upcoming events", events),
          asOfNote(data),
          exploreLinks(data)
        ),
      };
    }
    case "directory": {
      if (!route.kind) {
        const counts = (kind) =>
          data.entities.filter((entity) => entity.kind === kind && entityPath(entity)).length;
        const directories = routeMeta.directories
          .filter((directory) => directory.kind)
          .map(
            (directory) =>
              `${link(directory.path, directory.title)}${data.loaded ? ` · ${counts(directory.kind)} listed` : ""}`
          );
        return {
          ...base,
          body: pageMain(
            route.title,
            `<p>${escapeHtml(route.description)}</p>`,
            section("Directories", directories),
            asOfNote(data),
            exploreLinks(data)
          ),
        };
      }
      const entities = data.entities
        .filter((entity) => entity.kind === route.kind && entityPath(entity) && text(entity.name))
        .sort(byName);
      const items = entities.map(
        (entity) =>
          `${link(entityPath(entity), entity.name)}${locationLine(entity) ? ` · ${escapeHtml(locationLine(entity))}` : ""}`
      );
      return {
        ...base,
        body: pageMain(
          route.title,
          `<p>${escapeHtml(route.description)}</p>`,
          section("Listed", items),
          asOfNote(data),
          exploreLinks(data)
        ),
      };
    }
    default:
      return {
        ...base,
        body: pageMain(route.title, `<p>${escapeHtml(route.description)}</p>`, exploreLinks(data)),
      };
  }
}

/** The page (head values plus #app content) for one route. */
export function buildPage(route, data) {
  if (route.type === "event") return eventPage(route.event, data);
  if (route.type === "entity") {
    const detail = data.details.get(route.path);
    if (!detail) throw new Error(`Prerender: no detail loaded for ${route.path}.`);
    return entityPage(route, detail, data);
  }
  return stablePage(route, data);
}

/** Replace exactly one match, or fail the build: a silent miss would ship the homepage's tags. */
function replaceOnce(html, pattern, replacement, label) {
  const matches =
    html.match(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`)) ?? [];
  if (matches.length !== 1) {
    throw new Error(
      `Prerender: expected one ${label} in dist/index.html, found ${matches.length}.`
    );
  }
  return html.replace(pattern, () => replacement);
}

function metaTag(attribute, key) {
  return new RegExp(`<meta\\s+${attribute}="${key}"\\s+content="[^"]*"\\s*/>`);
}

/** Render one page from the built shell. */
export function renderPage(template, page, titleSuffix) {
  const title = escapeHtml(`${page.title}${titleSuffix}`);
  const description = escapeHtml(page.description);
  const url = escapeHtml(new URL(page.path, CANONICAL_ORIGIN).toString());
  let html = template;
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`, "<title>");
  html = replaceOnce(
    html,
    metaTag("name", "description"),
    `<meta name="description" content="${description}" />`,
    "meta description"
  );
  html = replaceOnce(
    html,
    metaTag("name", "robots"),
    `<meta name="robots" content="${escapeHtml(page.robots ?? "index, follow")}" />`,
    "meta robots"
  );
  html = replaceOnce(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${url}" />`,
    "canonical link"
  );
  const tags = [
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:url", url],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
  ];
  if (page.image) {
    // These shell tags describe the default image unless the build supplies a sleeve.
    const image = escapeHtml(page.image);
    tags.push(["property", "og:image", image], ["name", "twitter:image", image]);
    if (page.sleeve) {
      const alt = escapeHtml(`Vinyl sleeve for ${page.sleeve.name} on Salsa Segura`);
      tags.push(
        ["property", "og:image:width", SLEEVE_WIDTH],
        ["property", "og:image:height", SLEEVE_HEIGHT],
        ["property", "og:image:alt", alt],
        ["name", "twitter:image:alt", alt]
      );
    } else if (page.eventJsonLd) {
      // Event page with flyer: 1200x630 social preview with descriptive alt text
      // The image alt names the work, not the head: a dated title reads badly there.
      const alt = escapeHtml(`Flyer for ${page.imageAlt ?? page.title} on Salsa Segura`);
      tags.push(
        ["property", "og:image:width", SLEEVE_WIDTH],
        ["property", "og:image:height", SLEEVE_HEIGHT],
        ["property", "og:image:alt", alt],
        ["name", "twitter:image:alt", alt]
      );
    } else {
      for (const [attribute, key] of [
        ["property", "og:image:width"],
        ["property", "og:image:height"],
        ["property", "og:image:alt"],
        ["name", "twitter:image:alt"],
      ]) {
        html = replaceOnce(html, new RegExp(`\\s*${metaTag(attribute, key).source}`), "", key);
      }
    }
  }
  for (const [attribute, key, value] of tags) {
    html = replaceOnce(
      html,
      metaTag(attribute, key),
      `<meta ${attribute}="${key}" content="${value}" />`,
      key
    );
  }
  if (page.eventJsonLd) {
    // Same id the app's event page uses, so a client render replaces this block instead of adding a second one.
    html = replaceOnce(
      html,
      /<\/head>/,
      `    <script type="application/ld+json" id="event-detail-data">${page.eventJsonLd}</script>\n  </head>`,
      "</head>"
    );
  }
  if (page.profileJsonLd) {
    // The client replaces this same script when it loads or navigates.
    html = replaceOnce(
      html,
      /<\/head>/,
      `    <script type="application/ld+json" id="entity-profile-data">${page.profileJsonLd}</script>\n  </head>`,
      "</head>"
    );
  }
  html = replaceOnce(
    html,
    /<div id="app"><\/div>/,
    `<div id="app">${page.body}</div>`,
    "empty #app mount"
  );
  // Keep the supplied no-JavaScript navigation/store content, but avoid a
  // second page heading and repeated intro after #app gains static content.
  const fallbackIntro = /<h1\b[^>]*\bid="([^"]+)"[^>]*>[\s\S]*?<\/h1>(?:\s*<p>[\s\S]*?<\/p>)*/;
  const fallbackHeadingId = html.match(fallbackIntro)?.[1];
  if (!fallbackHeadingId)
    throw new Error("Prerender: the no-JavaScript fallback has no labelled heading.");
  return replaceOnce(
    html,
    fallbackIntro,
    `<h2 id="${escapeHtml(fallbackHeadingId)}">More from Salsa Segura</h2>`,
    "noscript guide intro"
  );
}

async function mapLimit(items, limit, fn) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) await fn(items[next++]);
    })
  );
}

async function fetchEntityDetails(config, routes) {
  const details = new Map();
  await mapLimit(
    routes.filter((route) => route.type === "entity"),
    DETAIL_CONCURRENCY,
    async ({ path, entity }) => {
      const detail = await supabaseJson(
        config,
        `Entity detail ${path}`,
        "/rest/v1/rpc/public_entity_detail",
        {
          body: { p_kind: entity.kind, p_slug: entity.slug },
        }
      );
      if (
        detail?.entity?.kind !== entity.kind ||
        detail.entity.slug !== entity.slug ||
        !text(detail.entity.name)
      ) {
        throw new Error(`Entity detail ${path} returned no matching entity.`);
      }
      details.set(path, detail);
    }
  );
  return details;
}

async function main() {
  loadBuildEnv();
  const template = await readFile(resolve("dist/index.html"), "utf8");
  const config = supabaseConfig();
  let events = [];
  let entities = [];
  let metros = [];
  if (config) {
    [events, entities, metros] = await Promise.all([
      fetchApprovedEvents(config, EVENT_FIELDS),
      fetchPublicEntities(config),
      fetchActiveMetros(config),
    ]);
  } else {
    console.warn("Prerender: Supabase is not configured; writing stable routes only.");
  }
  const routes = buildRouteTable(routeMeta, events, entities, metros);
  const data = {
    loaded: Boolean(config),
    builtAt: new Date(),
    events,
    entities,
    metros,
    details: config ? await fetchEntityDetails(config, routes) : new Map(),
  };
  const distRoot = resolve("dist");
  await mapLimit(routes, DETAIL_CONCURRENCY, async (route) => {
    const page = buildPage(route, data);
    const output = resolve(distRoot, `.${route.path}`, "index.html");
    if (!output.startsWith(distRoot + sep))
      throw new Error(`Prerender: ${route.path} resolves outside dist.`);
    const dir = dirname(output);
    await mkdir(dir, { recursive: true });
    if (page.sleeve)
      await writeFile(resolve(dir, "share.jpg"), await renderDjSleeve(page.sleeve, config.url));
    await writeFile(output, renderPage(template, page, routeMeta.titleSuffix), "utf8");
  });
  console.log(`Prerendered ${routes.length} routes.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
