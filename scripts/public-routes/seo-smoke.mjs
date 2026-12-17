#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import { CANONICAL_ORIGIN } from "./public-routes.mjs";

const timeout = () => AbortSignal.timeout(15000);

function inspectPage(route, html) {
  const dom = new JSDOM(html);
  const { document } = dom.window;
  const issues = [];
  const titles = document.querySelectorAll("title");
  if (titles.length !== 1 || !titles[0]?.textContent.trim()) {
    issues.push(`${route}: missing or duplicate title`);
  }
  const canonicals = document.querySelectorAll('link[rel~="canonical" i]');
  try {
    if (canonicals.length !== 1 || new URL(canonicals[0].getAttribute("href")).origin !== CANONICAL_ORIGIN) {
      throw new Error("missing, duplicate or off-host canonical");
    }
  } catch {
    issues.push(`${route}: missing, duplicate or off-host canonical`);
  }
  for (const script of document.querySelectorAll('script[type="application/ld+json" i]')) {
    let graph;
    try {
      graph = JSON.parse(script.textContent);
    } catch {
      issues.push(`${route}: invalid JSON-LD`);
      continue;
    }
    issues.push(...eventGraphIssues(route, graph));
  }
  const title = titles.length === 1 ? titles[0].textContent.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US') : '';
  dom.window.close();
  return { issues, title };
}

export function auditPage(route, html) {
  return inspectPage(route, html).issues;
}

/** A private or unapproved path that must never be listed or return a public page. */
export const PRIVATE_ROUTES = ["/admin/", "/host/", "/signin", "/auth/", "/founders"];

/** True for a path the public must never be given: a private area or a non-approved event route. */
export function isPrivatePath(path) {
  return PRIVATE_ROUTES.some((prefix) => path === prefix.replace(/\/$/, "") || path.startsWith(prefix));
}

const EVENT_TYPES = new Set(["Event", "DanceEvent", "MusicEvent", "EducationEvent", "SocialEvent"]);

/** The nodes of a JSON-LD value, flattening an array or a @graph. */
function graphNodes(value) {
  if (Array.isArray(value)) return value.flatMap(graphNodes);
  if (!value || typeof value !== "object") return [];
  return Array.isArray(value["@graph"]) ? [value, ...value["@graph"].flatMap(graphNodes)] : [value];
}

/**
 * Event-graph assertions the smoke check can make offline and deterministically:
 * an Event node has a name and a parseable startDate, and no endDate that is
 * before it. A page without an Event node has nothing to check.
 */
export function eventGraphIssues(route, graph) {
  const issues = [];
  for (const node of graphNodes(graph)) {
    const types = [node["@type"]].flat().filter((type) => typeof type === "string");
    if (!types.some((type) => EVENT_TYPES.has(type))) continue;
    if (typeof node.name !== "string" || !node.name.trim()) issues.push(`${route}: Event JSON-LD without a name`);
    const start = Date.parse(node.startDate ?? "");
    if (!Number.isFinite(start)) {
      issues.push(`${route}: Event JSON-LD without a parseable startDate`);
    } else if (node.endDate != null && !(Date.parse(node.endDate) >= start)) {
      issues.push(`${route}: Event JSON-LD endDate is not after its startDate`);
    }
    if (node.offers && (node.offers.price == null || !node.offers.priceCurrency)) {
      issues.push(`${route}: Event JSON-LD offer without both price and priceCurrency`);
    }
  }
  return issues;
}

export async function auditSite(baseUrl, fetcher = fetch) {
  const base = new URL(baseUrl);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
    throw new Error("Base URL must be an HTTP(S) origin without credentials or a path");
  }
  const issues = [];
  let sitemap;
  try {
    const response = await fetcher(new URL('/sitemap.xml', base), { redirect: 'manual', signal: timeout() });
    if (response.status !== 200) return [`/sitemap.xml: HTTP ${response.status}`];
    sitemap = new JSDOM(await response.text(), { contentType: 'text/xml' });
  } catch (error) {
    return [`/sitemap.xml: ${error.message}`];
  }
  const routes = new Set();
  for (const loc of sitemap.window.document.querySelectorAll('url > loc')) {
    try {
      const url = new URL(loc.textContent.trim());
      if (url.origin !== CANONICAL_ORIGIN || url.hash) throw new Error('off-host or invalid route');
      routes.add(url.pathname + url.search);
    } catch {
      issues.push(`/sitemap.xml: invalid or off-host route ${loc.textContent.trim()}`);
    }
  }
  sitemap.window.close();
  if (!routes.size) issues.push('/sitemap.xml: no public routes');
  for (const route of routes) {
    if (isPrivatePath(route)) issues.push(`/sitemap.xml: private route ${route} must not be listed`);
  }
  const list = [...routes];
  const seenTitles = new Map();
  for (let i = 0; i < list.length; i += 5) {
    const results = await Promise.all(list.slice(i, i + 5).map(async (route) => {
      try {
        const response = await fetcher(new URL(base.origin + route), { redirect: 'manual', signal: timeout() });
        if (response.status !== 200) return { route, issues: [`${route}: HTTP ${response.status}`] };
        return { route, ...inspectPage(route, await response.text()) };
      } catch (error) {
        return { route, issues: [`${route}: ${error.message}`] };
      }
    }));
    for (const result of results) {
      issues.push(...result.issues);
      if (!result.title) continue;
      const first = seenTitles.get(result.title);
      if (first) issues.push(`${result.route}: duplicate title also used by ${first}`);
      else seenTitles.set(result.title, result.route);
    }
  }
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2];
  if (!base || process.argv.length !== 3) {
    console.error('Usage: npm run check:seo -- <base-origin>');
    process.exitCode = 1;
  } else {
    try {
      const issues = await auditSite(base);
      if (issues.length) {
        console.error(issues.join('\n'));
        process.exitCode = 1;
      } else {
        console.log(`SEO smoke check passed: ${base}`);
      }
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
