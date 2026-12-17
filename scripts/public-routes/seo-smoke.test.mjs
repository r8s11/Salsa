import { test } from "vitest";
import assert from "node:assert/strict";
import { auditPage, auditSite, eventGraphIssues, isPrivatePath } from "./seo-smoke.mjs";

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

test("checks an Event graph's own facts and ignores pages without one", () => {
  const graph = (node) => `<script type="application/ld+json">${JSON.stringify(node)}</script>`;
  const good = { "@type": "DanceEvent", name: "Friday Social", startDate: "2026-12-19T01:00:00Z" };
  assert.deepEqual(eventGraphIssues("/events/x", good), []);
  assert.deepEqual(eventGraphIssues("/events/x", { "@type": "WebPage", name: "Home" }), []);
  assert.ok(eventGraphIssues("/events/x", { ...good, name: "" }).some((issue) => /without a name/.test(issue)));
  assert.ok(eventGraphIssues("/events/x", { ...good, startDate: "soon" }).some((issue) => /parseable startDate/.test(issue)));
  assert.ok(eventGraphIssues("/events/x", { ...good, endDate: "2026-12-18T00:00:00Z" }).some((issue) => /endDate/.test(issue)));
  assert.ok(eventGraphIssues("/events/x", { ...good, offers: { price: 10 } }).some((issue) => /priceCurrency/.test(issue)));
  assert.ok(eventGraphIssues("/events/x", { ...good, offers: { priceCurrency: "USD" } }).some((issue) => /price/.test(issue)));
  // A @graph and an array are both read.
  assert.deepEqual(eventGraphIssues("/events/x", { "@graph": [{ "@type": "WebSite" }, good] }), []);
  assert.deepEqual(eventGraphIssues("/events/x", [{ "@type": "Organization" }]), []);
  assert.ok(auditPage("/events/x", page(`${valid}${graph({ ...good, startDate: "" })}`)).some((issue) => /startDate/.test(issue)));
});

test("knows the private paths the public must never be given", () => {
  for (const path of ["/admin/events", "/host/events", "/signin", "/auth/callback", "/founders/invite"]) {
    assert.equal(isPrivatePath(path), true, path);
  }
  for (const path of ["/", "/events/friday-social", "/discover", "/hosting-guide", "/administrator"]) {
    assert.equal(isPrivatePath(path), false, path);
  }
  assert.equal(isPrivatePath("/host"), true);
});

test("fails a sitemap that lists a private route", async () => {
  const fetcher = async (url) =>
    String(url).endsWith("/sitemap.xml")
      ? new Response(`<urlset><url><loc>${origin}/admin/events</loc></url></urlset>`)
      : new Response(page(valid));
  const issues = await auditSite("http://localhost:5173", fetcher);
  assert.ok(issues.some((issue) => /private route \/admin\/events/.test(issue)), issues.join("\n"));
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
