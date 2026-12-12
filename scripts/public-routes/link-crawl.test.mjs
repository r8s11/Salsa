import { describe, expect, it, vi } from "vitest";
import { crawl, crawlableHref, formatReport, isPrivate } from "./link-crawl.mjs";

const ORIGIN = "http://localhost:4175";
const page = (links = []) => `<html><body>${links.map((href) => `<a href="${href}">link</a>`).join("")}</body></html>`;

/** A fetcher over a fixed site: path -> [status, html]. Unknown paths are 404. */
function site(routes) {
  return vi.fn(async (url) => {
    const path = new URL(url).pathname;
    const [status, html = ""] = routes[path] ?? [404, ""];
    return { status, headers: new Headers({ "content-type": "text/html" }), text: async () => html };
  });
}

describe("crawlableHref", () => {
  it("keeps same-origin paths and drops everything else", () => {
    expect(crawlableHref("/venues?city=boston", ORIGIN, `${ORIGIN}/`)).toBe("/venues?city=boston");
    expect(crawlableHref("https://evil.example/x", ORIGIN, `${ORIGIN}/`)).toBeNull();
    expect(crawlableHref("mailto:a@b.c", ORIGIN, `${ORIGIN}/`)).toBeNull();
    expect(crawlableHref("#main", ORIGIN, `${ORIGIN}/`)).toBe("/");
  });

  it("never follows a private area, even from a public page", () => {
    for (const href of ["/admin", "/admin/events", "/host/workspace", "/signin?next=/x", "/auth/callback", "/account"]) {
      expect(crawlableHref(href, ORIGIN, `${ORIGIN}/`), href).toBeNull();
      expect(isPrivate(href), href).toBe(true);
    }
    expect(crawlableHref("/hosting-guide", ORIGIN, `${ORIGIN}/`)).toBe("/hosting-guide");
  });
});

describe("crawl", () => {
  it("follows a valid page and reports a proven broken destination with its source", async () => {
    const fetcher = site({
      "/": [200, page(["/calendar", "/old-page", "/admin"])],
      "/calendar": [200, page(["/calendar?window=weekend"])],
      "/calendar?window=weekend": [200, page()],
    });
    const result = await crawl({ baseUrl: ORIGIN, entryPoints: ["/"], fetcher });

    expect(result.broken).toEqual([{ from: "/", to: "/old-page", status: 404 }]);
    expect([...result.checked.keys()].sort()).toEqual(["/", "/calendar", "/calendar?window=weekend", "/old-page"]);
    // The private link was seen and skipped, not requested.
    expect([...result.checked.keys()]).not.toContain("/admin");
    expect(result.skipped).toBe(1);
  });

  it("requests each destination once even when several pages link to it", async () => {
    const fetcher = site({
      "/": [200, page(["/a", "/b"])],
      "/a": [200, page(["/shared"])],
      "/b": [200, page(["/shared"])],
      "/shared": [200, page()],
    });
    await crawl({ baseUrl: ORIGIN, entryPoints: ["/"], fetcher });
    const requested = fetcher.mock.calls.map(([url]) => new URL(url).pathname);
    expect(requested.filter((path) => path === "/shared")).toHaveLength(1);
  });

  it("reports an unknown route as a 404 entry point, and an unapproved page as its real status", async () => {
    const fetcher = site({ "/": [200, page()], "/removed": [410, ""], "/gone": [404, ""] });
    const result = await crawl({ baseUrl: ORIGIN, entryPoints: ["/", "/does-not-exist", "/removed", "/gone"], fetcher });
    expect(result.broken).toEqual([
      { from: null, to: "/does-not-exist", status: 404 },
      { from: null, to: "/removed", status: 410 },
      { from: null, to: "/gone", status: 404 },
    ]);
  });

  it("stops at the page budget", async () => {
    const routes = { "/": [200, page(Array.from({ length: 10 }, (_, i) => `/p${i}`))] };
    for (let i = 0; i < 10; i += 1) routes[`/p${i}`] = [200, page([`/p${(i + 1) % 10}`])];
    const result = await crawl({ baseUrl: ORIGIN, entryPoints: ["/"], maxPages: 4, fetcher: site(routes) });
    expect(result.checked.size).toBe(4);
  });

  it("records a network error without throwing", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    const result = await crawl({ baseUrl: ORIGIN, entryPoints: ["/"], fetcher });
    expect(result.broken).toEqual([{ from: null, to: "/", status: "error: Error" }]);
  });

  it("formats a report that never names a private URL", async () => {
    const fetcher = site({ "/": [200, page(["/admin", "/broken"])] });
    const report = formatReport(await crawl({ baseUrl: ORIGIN, entryPoints: ["/"], fetcher }));
    expect(report).toContain("BROKEN /broken -> 404 (linked from /)");
    expect(report).toContain("1 private link(s) skipped");
    expect(report).not.toContain("/admin");
  });
});
