// Machine-readable summary of public listings for AI crawlers (llms.txt).
// Built only from the public projections the app reads — approved events
// (public_events), active metros (public_active_metros) and the public
// entity directory RPC — so nothing private or unapproved can appear, and
// no private route is ever listed. Same fetch contract as the sitemap.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_ORIGIN,
  ENTITY_KINDS,
  eventPath,
  fetchActiveMetros,
  fetchApprovedEvents,
  fetchPublicEntities,
  supabaseConfig,
} from "./public-routes.mjs";

const MAX_EVENTS_PER_METRO = 5;

/**
 * llms.txt content from public rows. Only approved upcoming events are
 * listed: a non-approved or past row never reaches the summary even if a
 * query returned it. Absent fields (no venue, no slug) omit their fragment
 * instead of inventing one.
 */
export function buildLlmsSummary({ events = [], entities = [], metros = [] } = {}, now = new Date()) {
  const nowMs = now.getTime();
  const upcoming = events
    .filter((event) => {
      if (event?.status != null && event.status !== "approved") return false;
      const at = Date.parse(event?.event_date ?? "");
      return Number.isFinite(at) && at >= nowMs && eventPath(event);
    })
    .sort((a, b) => Date.parse(a.event_date) - Date.parse(b.event_date));

  const lines = [
    "# Salsa Segura",
    "",
    "> A city-scoped guide to salsa and bachata events, classes and live music, with a public directory of venues, organizers, schools, instructors, artists and DJs.",
    "",
    "Only approved, upcoming public listings appear below. Account, admin and host areas are private and are not listed here or in robots.txt.",
    "",
  ];

  for (const metro of metros) {
    if (!metro?.slug || !metro?.name) continue;
    const count = Number.isFinite(metro.upcoming_event_count) ? metro.upcoming_event_count : 0;
    lines.push(`## ${metro.name}`, "");
    lines.push(
      `- [${metro.name} events](${CANONICAL_ORIGIN}/events/${metro.slug}): ${count} upcoming approved event${count === 1 ? "" : "s"}`,
    );
    for (const event of upcoming.filter((e) => e.city === metro.slug).slice(0, MAX_EVENTS_PER_METRO)) {
      const date = event.event_date.slice(0, 10);
      const venue = typeof event.location === "string" && event.location ? ` at ${event.location}` : "";
      const title = typeof event.title === "string" && event.title ? event.title : "Event";
      lines.push(`- [${title}](${CANONICAL_ORIGIN}${eventPath(event)}): ${date}${venue}`);
    }
    lines.push("");
  }

  const counts = new Map();
  for (const entity of entities) {
    if (entity?.status != null && entity.status !== "active") continue;
    if (!ENTITY_KINDS[entity?.kind]) continue;
    counts.set(entity.kind, (counts.get(entity.kind) ?? 0) + 1);
  }
  if (counts.size > 0) {
    lines.push("## Directory", "");
    for (const [kind, { label }] of Object.entries(ENTITY_KINDS)) {
      if (!counts.has(kind)) continue;
      lines.push(`- ${label}: ${counts.get(kind)} listed`);
    }
    lines.push("");
  }

  lines.push(
    "## More",
    "",
    `- [Calendar](${CANONICAL_ORIGIN}/calendar)`,
    `- [Directory](${CANONICAL_ORIGIN}/discover)`,
    `- [Sitemap](${CANONICAL_ORIGIN}/sitemap.xml)`,
    "",
  );
  return lines.join("\n");
}

/** Public rows, or an empty summary with a warning when the public read fails. */
async function collectPublicRows(warn = console.warn) {
  try {
    const config = supabaseConfig();
    if (!config) return { events: [], entities: [], metros: [] };
    const [events, entities, metros] = await Promise.all([
      fetchApprovedEvents(config, "id,slug,status,event_date,title,city,location"),
      fetchPublicEntities(config),
      fetchActiveMetros(config),
    ]);
    return { events, entities, metros };
  } catch (error) {
    warn(
      `Summary dynamic listings omitted; writing the stable summary only: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { events: [], entities: [], metros: [] };
  }
}

async function main() {
  const rows = await collectPublicRows();
  const output = resolve("dist/llms.txt");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, buildLlmsSummary(rows), "utf8");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
