import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_ORIGIN,
  buildRouteTable,
  fetchActiveMetros,
  fetchApprovedEvents,
  fetchPublicEntities,
  isIndexable,
  loadBuildEnv,
  routeMeta,
  supabaseConfig,
} from "./public-routes.mjs";

const W3C_DATETIME = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/;

/**
 * `<lastmod>` for a public timestamp, or an empty string when the row exposes
 * none or exposes something that is not a date. A valid W3C datetime is
 * emitted verbatim, so the sitemap never invents or rounds a date; anything
 * else that parses is normalised to ISO, and unparseable values are omitted.
 */
export function lastmodTag(value) {
  const source = typeof value === "string" ? value.trim() : "";
  if (!source || !Number.isFinite(Date.parse(source))) return "";
  return `<lastmod>${W3C_DATETIME.test(source) ? source : new Date(source).toISOString()}</lastmod>`;
}

export function buildSitemapXml(events, entities = [], metros = []) {
  const urls = buildRouteTable(routeMeta, events, entities, metros)
    .filter(isIndexable)
    .map((route) => {
      // public_events exposes updated_at; the public entity directory exposes no timestamp, so entity URLs stay undated.
      const lastmod = lastmodTag(route.event?.updated_at ?? route.entity?.updated_at);
      // public_active_metros exposes no update timestamp, so metro URLs stay undated like entities.
      return `  <url><loc>${CANONICAL_ORIGIN}${route.path}</loc>${lastmod}</url>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** Dynamic rows, or the stable-route fallback with a warning when the public read fails. */
export async function collectPublicRows(fetchRows, warn = console.warn) {
  try {
    return await fetchRows();
  } catch (error) {
    warn(
      `Sitemap dynamic URLs omitted; using stable routes only: ${error instanceof Error ? error.message : String(error)}`
    );
    return { events: [], entities: [], metros: [] };
  }
}

async function fetchPublicRows() {
  const config = supabaseConfig();
  if (!config) return { events: [], entities: [], metros: [] };
  const [events, entities, metros] = await Promise.all([
    // city and the event types decide which metros get an indexable classes page.
    fetchApprovedEvents(config, "id,slug,status,updated_at,city,event_type,event_types"),
    fetchPublicEntities(config),
    fetchActiveMetros(config),
  ]);
  return { events, entities, metros };
}

async function main() {
  loadBuildEnv();

  const { events, entities, metros } = await collectPublicRows(fetchPublicRows);
  const output = resolve("dist/sitemap.xml");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, buildSitemapXml(events, entities, metros), "utf8");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
