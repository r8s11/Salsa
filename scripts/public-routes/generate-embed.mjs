// Standalone, read-only embed of a city's approved upcoming events for partner
// websites. Built at deploy time from the same public Supabase contracts as the
// sitemap (public_events, public_active_metros), through the publishable key
// only, so pending, rejected, archived or cancelled events and private records
// can never appear. The output is a self-contained HTML page meant for an
// iframe: no scripts, no third-party requests, no cookies, no tracking.
//
// It is a snapshot: an event added or removed after the build appears only after
// the next build. Rebuild on a schedule to bound that staleness.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_ORIGIN,
  eventPath,
  fetchActiveMetros,
  fetchApprovedEvents,
  loadBuildEnv,
  supabaseConfig,
} from "./public-routes.mjs";

export const EMBED_DIR = "embed";
export const EMBED_EVENT_LIMIT = 6;
const TIME_ZONE = "America/New_York";
const EMBED_COLUMNS =
  "id,slug,title,event_date,event_time,event_type,event_types,location,address,city,price_type,price_amount";
const EVENT_TYPE_LABELS = {
  social: "Social",
  class: "Class",
  workshop: "Workshop",
  live_music: "Live Music",
  concert: "Concert",
};

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

const text = (value) => (typeof value === "string" ? value.trim() : "");

/** Public http(s) links only: a bare canonical path resolves against the site origin. */
function publicHref(value) {
  try {
    const url = new URL(text(value), CANONICAL_ORIGIN);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

const when = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const asOfDay = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  month: "long",
  day: "numeric",
  year: "numeric",
});

const TYPE_LABELS = (event) => {
  const types = Array.isArray(event?.event_types) && event.event_types.length
    ? [...new Set(event.event_types)]
    : event?.event_type ? [event.event_type] : [];
  return types.map((type) => EVENT_TYPE_LABELS[type]).filter(Boolean);
};

/**
 * A civic event is real when it has a routable approved page, a title and a
 * parseable date, and it has not started before the build (`now`). The date is
 * the only filter: the caller already reads only approved rows.
 */
export function usableEvent(event, now) {
  return Boolean(eventPath(event) && text(event?.title) && Number.isFinite(Date.parse(event?.event_date)))
    && Date.parse(event.event_date) >= now;
}

/**
 * Upcoming approved events for one metro, soonest first, capped. A row with an
 * explicit non-approved status is dropped even if a caller's query returned it,
 * and one city's events never leak into another city's embed.
 */
export function selectEmbedEvents(events, metroSlug, now, limit = EMBED_EVENT_LIMIT) {
  return (Array.isArray(events) ? events : [])
    .filter((event) => event?.status == null || event.status === "approved")
    .filter((event) => text(event?.city) === metroSlug)
    .filter((event) => usableEvent(event, now))
    .sort((a, b) => Date.parse(a.event_date) - Date.parse(b.event_date) || String(a.id).localeCompare(String(b.id)))
    .slice(0, limit);
}

function eventRow(event) {
  const path = eventPath(event);
  const href = path ? publicHref(path) : null;
  const place = text(event.location);
  const types = TYPE_LABELS(event);
  const price = event.price_type === "free" ? "Free" : "";
  const date = new Date(event.event_date);
  const title = escapeHtml(text(event.title));
  return [
    `<li class="sse-event">`,
    `<time class="sse-when" datetime="${escapeHtml(event.event_date)}">${escapeHtml(when.format(date))}</time>`,
    href
      ? `<a class="sse-title" href="${escapeHtml(href)}" target="_blank" rel="noopener">${title}</a>`
      : `<span class="sse-title">${title}</span>`,
    types.length ? `<span class="sse-type">${escapeHtml(types.join(" · "))}</span>` : "",
    place ? `<span class="sse-place">${escapeHtml(place)}</span>` : "",
    price ? `<span class="sse-price">${escapeHtml(price)}</span>` : "",
    `</li>`,
  ].join("");
}

/**
 * The embed page for one metro: a heading, the event list (or an honest empty
 * message), and a link back to the full calendar on Salsa Segura. Inline styles
 * only, so the page needs no asset from the main app and cannot be framed into
 * reading a private route.
 */
export function buildEmbedHtml({ metroSlug, metroName, events }) {
  const name = text(metroName);
  if (!name) throw new Error("Embed: a metro name is required");
  const calendar = publicHref(`/events/${encodeURIComponent(metroSlug)}`);
  const rows = events.map(eventRow).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(name)} salsa & bachata events · Salsa Segura</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;background:#12100e;color:#f4ede4}
.sse{max-width:560px;padding:16px}
.sse-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0 0 12px}
.sse-head h1{margin:0;font-size:1.05rem;line-height:1.3}
.sse-brand{font-size:.72rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#e8b04b;text-decoration:none;white-space:nowrap}
.sse-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.sse-event{display:grid;gap:2px;padding:10px 12px;border:1px solid #3a332c;border-radius:10px;background:#1a1714}
.sse-when{font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;color:#b9a892}
.sse-title{color:#f4ede4;font-weight:700;text-decoration:none;overflow-wrap:anywhere}
.sse-title:hover,.sse-title:focus-visible{color:#e8b04b}
a:focus-visible{outline:2px solid #e8b04b;outline-offset:3px;border-radius:4px}
.sse-type,.sse-place,.sse-price{font-size:.8rem;color:#b9a892}
.sse-empty{margin:0;padding:12px;border:1px dashed #3a332c;border-radius:10px;color:#b9a892}
.sse-foot{margin:12px 0 0;font-size:.8rem}
.sse-foot a{color:#e8b04b}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>
</head>
<body>
<main class="sse" aria-labelledby="sse-heading">
<header class="sse-head">
<h1 id="sse-heading">${escapeHtml(name)} salsa &amp; bachata</h1>
<a class="sse-brand" href="${escapeHtml(CANONICAL_ORIGIN)}" target="_blank" rel="noopener">Salsa Segura</a>
</header>
${rows
    ? `<ul class="sse-list">\n${rows}\n</ul>`
    : `<p class="sse-empty">No upcoming public events are listed for ${escapeHtml(name)} right now.</p>`}
<p class="sse-foot"><a href="${escapeHtml(calendar)}" target="_blank" rel="noopener">See all ${escapeHtml(name)} events on Salsa Segura</a></p>
</main>
</body>
</html>
`;
}

/** The copyable iframe snippet. Fixed height, no scripts, no tracking parameters. */
export function embedSnippet(metroSlug, { width = "100%", height = 420 } = {}) {
  const src = `${CANONICAL_ORIGIN}/${EMBED_DIR}/${encodeURIComponent(metroSlug)}.html`;
  return `<iframe src="${src}" title="Salsa Segura dance events" width="${escapeHtml(width)}" height="${escapeHtml(String(height))}" loading="lazy" style="border:0;max-width:100%"></iframe>`;
}

/** A plain-text index for partners: one entry per metro plus its snippet. */
export function buildEmbedIndex(metros) {
  return [
    "Salsa Segura embeds",
    "",
    "Read-only upcoming-event widgets for partner pages. Each embed lists approved",
    "public events only, links back to Salsa Segura, and loads no third-party",
    "tracking. Copy the iframe snippet for your city.",
    "",
    ...metros.flatMap(({ slug, name }) => [
      `${name}: ${CANONICAL_ORIGIN}/${EMBED_DIR}/${encodeURIComponent(slug)}.html`,
      embedSnippet(slug),
      "",
    ]),
  ].join("\n");
}

async function fetchEmbedRows() {
  const config = supabaseConfig();
  if (!config) return { events: [], metros: [] };
  const [events, metros] = await Promise.all([
    fetchApprovedEvents(config, EMBED_COLUMNS),
    fetchActiveMetros(config),
  ]);
  return { events, metros };
}

async function main() {
  loadBuildEnv();
  const { events, metros } = await fetchEmbedRows();
  const builtAt = Date.now();
  const written = [];
  for (const metro of metros) {
    const name = text(metro?.name);
    const eventsForMetro = selectEmbedEvents(events, metro.slug, builtAt);
    const output = resolve(`dist/${EMBED_DIR}/${metro.slug}.html`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, buildEmbedHtml({ metroSlug: metro.slug, metroName: name, events: eventsForMetro }), "utf8");
    written.push({ slug: metro.slug, name, count: eventsForMetro.length });
  }
  const index = resolve(`dist/${EMBED_DIR}/index.txt`);
  await mkdir(dirname(index), { recursive: true });
  await writeFile(index, buildEmbedIndex(written), "utf8");
  console.log(`Embed: wrote ${written.length} metro widget(s) and the index as of ${asOfDay.format(new Date(builtAt))}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
