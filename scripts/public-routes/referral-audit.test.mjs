import { test } from "vitest";
import assert from "node:assert/strict";
import {
  auditDestinations,
  classifyDestination,
  firstDate,
  formatReport,
  sampleUrls,
  sitemapLocs,
} from "./referral-audit.mjs";

// 2026-12-13 in UTC day numbers.
const TODAY = Date.UTC(2026, 11, 13) / 86_400_000;

const page = ({ title = "Event", h1 = "", links = [], gone = false }) =>
  `<html><head><title>${title}</title></head><body><h1>${h1}</h1>${
    gone ? "<p>This event is no longer listed.</p>" : ""
  }${links.map((href) => `<a href="${href}">x</a>`).join("")}</body></html>`;

test("parses both date word orders and rejects non-months", () => {
  assert.equal(firstDate("Bachata at Solas · Oct 22, 2026"), Date.UTC(2026, 9, 22) / 86_400_000);
  assert.equal(firstDate("Saturday 5 Dec 2026"), Date.UTC(2026, 11, 5) / 86_400_000);
  assert.equal(firstDate("Salsa 2027"), null);
  assert.equal(firstDate(""), null);
});

test("a past date shown as current is an expired destination with recovery", () => {
  const row = classifyDestination(
    { url: "/events/a", status: 200, body: page({ title: "Passion Thursdays · Oct 22, 2026", links: ["/events/new-york-city", "/series/passion"] }) },
    { today: TODAY }
  );
  assert.equal(row.verdict, "expired-with-recovery");
  assert.equal(row.recovery, "/series/passion");
});

test("an upcoming date is live", () => {
  const row = classifyDestination(
    { url: "/events/b", status: 200, body: page({ title: "NYE Social · Dec 31, 2026", links: ["/calendar"] }) },
    { today: TODAY }
  );
  assert.equal(row.verdict, "live");
});

test("the no-longer-listed page falls back to city then calendar", () => {
  const city = classifyDestination(
    { url: "/events/c", status: 200, body: page({ gone: true, links: ["/events/boston", "/calendar"] }) },
    { today: TODAY }
  );
  assert.equal(city.verdict, "expired-with-recovery");
  assert.equal(city.recovery, "/events/boston");
  const calendar = classifyDestination(
    { url: "/events/d", status: 200, body: page({ gone: true, links: ["/calendar"] }) },
    { today: TODAY }
  );
  assert.equal(calendar.recovery, "/calendar");
});

test("non-200 and redirects are classified, not guessed", () => {
  assert.equal(classifyDestination({ url: "/events/e", status: 404 }, { today: TODAY }).verdict, "dead-end");
  const redirect = classifyDestination({ url: "/e/abc", status: 301, location: "/events/x" }, { today: TODAY });
  assert.equal(redirect.verdict, "redirect");
  assert.equal(redirect.recovery, "/events/x");
});

test("sampling is deterministic and capped", () => {
  const urls = Array.from({ length: 100 }, (_, index) => `/events/${index}`);
  const first = sampleUrls(urls, 10);
  assert.deepEqual(first, sampleUrls([...urls].reverse(), 10));
  assert.equal(first.length, 10);
  assert.deepEqual(sampleUrls(["/b", "/a", "/a"], 5), ["/a", "/b"]);
});

test("audit uses the injected fetcher and records a request failure", async () => {
  const requested = [];
  const fetcher = async (url, options) => {
    requested.push([url, options.redirect]);
    if (url.endsWith("/events/boom")) throw new Error("timeout");
    return new Response(page({ title: "Social · Dec 20, 2026" }), { status: 200 });
  };
  const rows = await auditDestinations(["/events/ok", "/events/boom"], { fetcher, today: TODAY });
  assert.deepEqual(requested, [["/events/boom", "manual"], ["/events/ok", "manual"]]);
  const byUrl = Object.fromEntries(rows.map((row) => [row.url, row.verdict]));
  assert.equal(byUrl["/events/ok"], "live");
  assert.equal(byUrl["/events/boom"], "dead-end");
});

test("sitemap parsing keeps only loc entries and the report counts verdicts", () => {
  assert.deepEqual(sitemapLocs('<urlset><url><loc>https://x/a</loc></url><url><loc>https://x/b</loc></url></urlset>'), [
    "https://x/a",
    "https://x/b",
  ]);
  const report = formatReport(
    [
      { url: "https://x/events/a", status: 200, verdict: "live", recovery: null, reason: "upcoming date" },
      { url: "https://x/events/b", status: 404, verdict: "dead-end", recovery: null, reason: "HTTP 404" },
    ],
    { date: "2026-12-13" }
  );
  assert.match(report, /live: 1 · dead-end: 1/);
  assert.match(report, /\| `\/events\/b` \| 404 \| dead-end/);
});
