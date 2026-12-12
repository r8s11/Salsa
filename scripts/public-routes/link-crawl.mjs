// Bounded internal link crawl for the built public site.
//
// Starts at a few public entry pages, follows only same-origin links found in
// the served HTML, and stops at a page budget. Each destination is requested
// once and its status recorded, so a broken internal link is proven, not
// guessed: the report names the source page, the link, and the response.
//
// Never crawls a private area: a path under one of PRIVATE_PREFIXES is skipped
// even if a public page links to it, and the report never prints a private URL.
import { JSDOM } from "jsdom";

export const PRIVATE_PREFIXES = ["/admin", "/host", "/auth", "/signin", "/founders", "/account"];

export const ENTRY_POINTS = ["/", "/calendar", "/discover", "/help"];

export const isPrivate = (path) =>
  PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`));

/** Same-origin, http(s), no hash, no private area, and a path we can request. */
export function crawlableHref(href, origin, base) {
  let url;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  if (!["http:", "https:"].includes(url.protocol)) return null;
  if (isPrivate(url.pathname)) return null;
  return url.pathname + url.search;
}

/**
 * One crawl. `fetcher` is `fetch` by default and is injected in tests.
 * Returns { checked: Map<path, status>, broken: [{from, to, status}], skipped: number }.
 */
export async function crawl({
  baseUrl,
  maxPages = 60,
  fetcher = fetch,
  entryPoints = ENTRY_POINTS,
  timeoutMs = 15000,
}) {
  const origin = new URL(baseUrl).origin;
  const status = new Map();
  const broken = [];
  const queue = entryPoints.map((path) => ({ path, from: null }));
  const seen = new Set();
  let skipped = 0;

  while (queue.length > 0 && status.size < maxPages) {
    const { path, from } = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);

    let response;
    try {
      response = await fetcher(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      status.set(path, 0);
      broken.push({ from, to: path, status: `error: ${error instanceof Error ? error.name : "network"}` });
      continue;
    }
    status.set(path, response.status);
    if (response.status !== 200) {
      broken.push({ from, to: path, status: response.status });
      continue;
    }

    const type = response.headers?.get?.("content-type") ?? "text/html";
    if (!type.includes("text/html")) continue;
    const dom = new JSDOM(await response.text());
    for (const anchor of dom.window.document.querySelectorAll("a[href]")) {
      const next = crawlableHref(anchor.getAttribute("href"), origin, new URL(path, origin));
      if (next === null) {
        if (anchor.getAttribute("href")?.startsWith("/") && isPrivate(anchor.getAttribute("href"))) skipped += 1;
        continue;
      }
      if (!seen.has(next)) queue.push({ path: next, from: path });
    }
    dom.window.close();
  }

  return { checked: status, broken, skipped };
}

/** A short report. Private URLs are never included. */
export function formatReport({ checked, broken, skipped }) {
  const lines = [`Checked ${checked.size} public page(s); ${skipped} private link(s) skipped.`];
  for (const item of broken) {
    lines.push(`BROKEN ${item.to} -> ${item.status}${item.from ? ` (linked from ${item.from})` : " (entry point)"}`);
  }
  return lines.join("\n");
}
