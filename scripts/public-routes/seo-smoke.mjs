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
    try {
      JSON.parse(script.textContent);
    } catch {
      issues.push(`${route}: invalid JSON-LD`);
    }
  }
  const title = titles.length === 1 ? titles[0].textContent.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US') : '';
  dom.window.close();
  return { issues, title };
}

export function auditPage(route, html) {
  return inspectPage(route, html).issues;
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
