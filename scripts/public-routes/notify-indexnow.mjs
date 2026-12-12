// Submit changed public URLs to IndexNow after a build. Disabled unless
// INDEXNOW_KEY is set; see scripts/public-routes/indexnow.mjs for the rules.
//
//   INDEXNOW_KEY=<key> npm run notify:indexnow
//
// The previous published URL list is kept in .indexnow/urls.json (gitignored)
// so the next run knows what was added, changed or removed. A missing file
// means "first run": every current URL is treated as new.
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { changedUrls, publicUrls, submit } from "./indexnow.mjs";
import {
  CANONICAL_ORIGIN,
  buildRouteTable,
  fetchActiveMetros,
  fetchApprovedEvents,
  fetchPublicEntities,
  loadBuildEnv,
  routeMeta,
  supabaseConfig,
} from "./public-routes.mjs";

export const STATE_FILE = ".indexnow/urls.json";

export function readState(file = STATE_FILE) {
  if (!existsSync(file)) return { urls: [] };
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    return { urls: Array.isArray(parsed.urls) ? parsed.urls : [] };
  } catch {
    return { urls: [] };
  }
}

async function main() {
  loadBuildEnv();
  const key = process.env.INDEXNOW_KEY ?? "";
  if (!key) {
    console.log("IndexNow disabled: set INDEXNOW_KEY to submit changed URLs.");
    return;
  }

  const config = supabaseConfig();
  if (!config) {
    console.log("IndexNow skipped: Supabase is not configured, so there is no public URL list.");
    return;
  }
  const [events, entities, metros] = await Promise.all([
    fetchApprovedEvents(config, "id,slug,status,updated_at,city,event_type,event_types"),
    fetchPublicEntities(config),
    fetchActiveMetros(config),
  ]);
  const routes = buildRouteTable(routeMeta, events, entities, metros);
  const current = publicUrls(routes).map((url) => new URL(url).pathname);

  // An event's updated_at newer than the last run marks it modified; entity
  // and metro rows expose no timestamp, so they are only reported when their
  // path set changes.
  const state = readState();
  const previousRunAt = Date.parse(state.checkedAt ?? "") || 0;
  const modified = events
    .filter((event) => Date.parse(event.updated_at ?? "") > previousRunAt)
    .map((event) => routes.find((route) => route.event?.id === event.id)?.path)
    .filter(Boolean);

  const changed = changedUrls(state.urls, current, modified);
  if (changed.length === 0) {
    console.log("IndexNow: nothing changed since the last run.");
  } else {
    const result = await submit({
      urls: changed.map((path) => `${CANONICAL_ORIGIN}${path}`),
      key,
      dryRun: process.env.INDEXNOW_DRY_RUN === "1",
    });
    if (result.request) {
      console.log(`IndexNow dry run: would POST to ${result.request.endpoint}`);
      console.log(JSON.stringify(result.request.payload, null, 2));
    }
    console.log(
      result.sent.length
        ? `IndexNow: submitted ${result.sent.length} URL(s), HTTP ${result.status}.`
        : `IndexNow: not submitted (${result.skipped}). The sitemap still covers discovery.`
    );
    // Keep the old state on failure so the next run retries the same URLs.
    if (result.sent.length === 0) return;
  }

  const output = resolve(STATE_FILE);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify({ urls: current, checkedAt: new Date().toISOString() }, null, 2), "utf8");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
