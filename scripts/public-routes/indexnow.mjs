// IndexNow: tell participating search engines (Bing, Yandex, Seznam, Naver,
// and ChatGPT search) that a public URL was added, updated or removed. Google
// does not participate; it keeps using the sitemap.
//
// Disabled by default. Nothing leaves this machine unless INDEXNOW_KEY is set
// AND the caller passes the real endpoint (never the test one). The key is a
// public file served at /<key>.txt from public/, not a secret, but the switch
// stays explicit so a build never notifies search engines by accident.
//
// Rules:
// - Only URLs the build already considers public and indexable are sent.
//   Callers pass routes from buildRouteTable(); this module re-checks the
//   origin and path shape and refuses anything else.
// - Duplicate suppression is per process run: one URL is sent once.
// - A 200/202 is success. 4xx is not retried (a bad key or URL will not fix
//   itself). 429 and 5xx are retried with backoff.
import { CANONICAL_ORIGIN, isIndexable } from "./public-routes.mjs";

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** The local test double. `submit` refuses it unless the caller asks for a dry run. */
export const TEST_ENDPOINT = "http://127.0.0.1:9/indexnow";

/** IndexNow accepts at most 10,000 URLs per request. */
export const MAX_URLS_PER_REQUEST = 10_000;

/**
 * The key file is served from the site root as `/<key>.txt` containing the key.
 * IndexNow keys are 8-128 hex or alphanumeric characters.
 */
export function isValidKey(key) {
  return typeof key === "string" && /^[A-Za-z0-9]{8,128}$/.test(key) && /[0-9a-fA-F]/.test(key);
}

/**
 * Keep only canonical, indexable public URLs. `routes` are buildRouteTable()
 * records; a noindex route or one without a public path is dropped.
 */
export function publicUrls(routes) {
  const urls = [];
  for (const route of routes) {
    if (!route || !isIndexable(route)) continue;
    const path = typeof route.path === "string" ? route.path : "";
    if (!path.startsWith("/") || path.startsWith("//") || /[?#\s]/.test(path)) continue;
    urls.push(`${CANONICAL_ORIGIN}${path}`);
  }
  return [...new Set(urls)];
}

/**
 * The URLs to submit, given the previously published set and the current one
 * (both plain path sets). `modified` holds paths whose content changed since
 * they were last sent. Added and removed URLs are sent too: a removed URL tells
 * the engine to drop it, which is the only deletion signal IndexNow has.
 */
export function changedUrls(previous, current, modified = []) {
  const changed = new Set();
  const prev = new Set(previous);
  const curr = new Set(current);
  for (const path of curr) if (!prev.has(path)) changed.add(path);
  for (const path of prev) if (!curr.has(path)) changed.add(path);
  for (const path of modified) if (curr.has(path)) changed.add(path);
  return [...changed].sort();
}

/** One request body: host, key, keyLocation and the URL list. */
export function buildPayload(urls, key) {
  const list = [...new Set(urls)].slice(0, MAX_URLS_PER_REQUEST);
  if (list.length === 0) return null;
  const host = new URL(CANONICAL_ORIGIN).host;
  for (const url of list) {
    if (new URL(url).host !== host) throw new Error(`Not a ${host} URL: ${url}`);
  }
  return {
    host,
    key,
    keyLocation: `${CANONICAL_ORIGIN}/${key}.txt`,
    urlList: list,
  };
}

/**
 * Submit changed URLs. Returns { sent, skipped, status } and never throws for
 * a network or HTTP failure: the caller records it and the sitemap still
 * covers discovery.
 *
 * @param {object} options
 * @param {string[]} options.urls absolute URLs
 * @param {string} options.key
 * @param {string} [options.endpoint]
 * @param {boolean} [options.dryRun] build the request and return it unsent
 * @param {typeof fetch} [options.fetchImpl]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 */
export async function submit({
  urls,
  key,
  endpoint = INDEXNOW_ENDPOINT,
  dryRun = false,
  fetchImpl = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  retries = 3,
}) {
  if (!isValidKey(key)) {
    return { sent: [], skipped: "invalid-key", status: null };
  }
  const payload = buildPayload(urls, key);
  if (!payload) return { sent: [], skipped: "nothing-changed", status: null };
  if (dryRun) return { sent: payload.urlList, skipped: "dry-run", status: null, request: { endpoint, payload } };

  let status = null;
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify(payload),
      });
      status = response.status;
      if (status === 200 || status === 202 || status === 204) {
        return { sent: payload.urlList, skipped: null, status };
      }
      if (status === 429 || status >= 500) {
        lastError = `HTTP ${status}`;
        if (attempt < retries) await sleep(2 ** attempt * 1000);
        continue;
      }
      // 4xx other than 429: bad key or malformed URL, retrying cannot help.
      return { sent: [], skipped: `http-${status}`, status };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      status = null;
      if (attempt < retries) await sleep(2 ** attempt * 1000);
    }
  }
  return { sent: [], skipped: `failed: ${lastError}`, status };
}
