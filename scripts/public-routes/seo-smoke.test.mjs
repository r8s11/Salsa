import { test } from "vitest";
import assert from "node:assert/strict";
import { auditPage, auditSite } from "./seo-smoke.mjs";

const origin = "https://www.salsasegura.com";
const page = (head) => `<!doctype html><html><head>${head}</head><body></body></html>`;
const valid = `<title>Calendar</title><link rel="canonical" href="${origin}/calendar"><script type="application/ld+json">{"@type":"WebPage"}</script>`;

test("accepts valid markup and permits pages without JSON-LD", () => {
  assert.deepEqual(auditPage("/calendar", page(valid)), []);
  assert.deepEqual(auditPage("/calendar", page(`<title>Calendar</title><link rel="canonical" href="${origin}/calendar">`)), []);
});

test("reports each seeded fault with its route", () => {
  for (const [head, reason] of [
    [`<link rel="canonical" href="${origin}/calendar">`, /title/i],
    [`${valid}<title>Duplicate</title>`, /title/i],
    [`<title>Calendar</title>`, /canonical/i],
    [`<title>Calendar</title><link rel="canonical" href="https://evil.example/calendar">`, /canonical/i],
    [`${valid}<script type="application/ld+json">{invalid}</script>`, /JSON-LD/i],
  ]) {
    const issues = auditPage("/calendar", page(head));
    assert.ok(issues.some((issue) => issue.includes("/calendar") && reason.test(issue)), issues.join("\n"));
  }
});

test("uses sitemap routes on requested host and reports non-200 statuses", async () => {
  const calls = [];
  const mockFetch = async (url, options) => {
    calls.push([String(url), options]);
    if (String(url).endsWith("/sitemap.xml")) {
      return new Response(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/calendar</loc></url></urlset>`);
    }
    return new Response("not found", { status: 404 });
  };
  const issues = await auditSite("http://127.0.0.1:5173", mockFetch);
  assert.ok(issues.some((issue) => /\/calendar.*404/.test(issue)), issues.join("\n"));
  assert.equal(calls[1][0], "http://127.0.0.1:5173/calendar");
  assert.equal(calls[1][1].redirect, "manual");
});

test("reports duplicate titles across distinct routes", async () => {
  const fetcher = async (url) => String(url).endsWith("/sitemap.xml")
    ? new Response(`<urlset><url><loc>${origin}/first</loc></url><url><loc>${origin}/second</loc></url></urlset>`)
    : new Response(page(valid));
  const issues = await auditSite("http://localhost:5173", fetcher);
  assert.ok(issues.some((issue) => /duplicate title/i.test(issue) && issue.includes("/first") && issue.includes("/second")), issues.join("\n"));
});

test("keeps double-slash sitemap paths on the selected origin", async () => {
  const calls = [];
  const fetcher = async (url) => {
    calls.push(String(url));
    if (calls.length === 1) return new Response(`<urlset><url><loc>${origin}//evil.example/path</loc></url></urlset>`);
    return new Response(page(valid));
  };
  await auditSite("http://localhost:5173", fetcher);
  assert.equal(calls[1], "http://localhost:5173//evil.example/path");
});

test("rejects empty, malformed, or off-host sitemap routes", async () => {
  for (const xml of ["<broken>", "<urlset></urlset>", `<urlset><url><loc>https://evil.example/</loc></url></urlset>`]) {
    const issues = await auditSite("http://localhost:5173", async () => new Response(xml));
    assert.ok(issues.length, xml);
  }
});
