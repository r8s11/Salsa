import { describe, expect, it, vi } from "vitest";
import { buildSitemapXml, collectPublicRows, imageLoc, lastmodTag } from "./generate-sitemap.mjs";
import { buildRouteTable, isIndexable, routeMeta } from "./public-routes.mjs";

// Rows shaped like public_active_metros: a metro is indexable only with an approved upcoming event.
const METROS = [
  { slug: "boston", name: "Boston" },
  { slug: "new-york-city", name: "New York City" },
  { slug: "miami", name: "Miami" },
].map((metro) => ({ ...metro, upcoming_event_count: 2, next_event_at: "2099-01-01T00:00:00Z" }));

const listedPaths = (xml) =>
  [...xml.matchAll(/<loc>https:\/\/www\.salsasegura\.com([^<]*)<\/loc>/g)].map((match) => match[1]);

describe("event images", () => {
  const event = {
    id: "123e4567-e89b-12d3-a456-426614174000",
    slug: "friday-dance",
    status: "approved",
    event_date: "2099-01-01T00:00:00Z",
    city: "boston",
    image_url: "https://img.example/main.jpg",
    image_urls: ["https://img.example/main.jpg", "https://img.example/second.jpg"],
  };

  it("lists each approved event image once, under its page", () => {
    const xml = buildSitemapXml([event]);
    expect(xml).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(xml.match(/<image:loc>https:\/\/img\.example\/main\.jpg<\/image:loc>/g)).toHaveLength(1);
    expect(xml).toContain("<image:loc>https://img.example/second.jpg</image:loc>");
  });

  it("declares no image namespace and lists no image when there is nothing to show", () => {
    const xml = buildSitemapXml([{ ...event, image_url: null, image_urls: [] }]);
    expect(xml).not.toContain("xmlns:image");
    expect(xml).not.toContain("<image:image>");
  });

  it("never lists an image for a page that is not in the sitemap (unapproved or noindex)", () => {
    // A pending event has no public path, so its image cannot appear.
    const xml = buildSitemapXml([{ ...event, status: "pending" }]);
    expect(xml).not.toContain("img.example");
  });

  it("drops a relative or non-http image value instead of guessing an origin", () => {
    expect(imageLoc("/local.jpg")).toBe("");
    expect(imageLoc("javascript:alert(1)")).toBe("");
    expect(imageLoc("https://img.example/a.jpg")).toBe("https://img.example/a.jpg");
  });
});

describe("buildSitemapXml", () => {
  it("indexes the public help hub and all audience guides", () => {
    const xml = buildSitemapXml([]);
    for (const slug of ["", "/dancers", "/djs", "/venues", "/organizers", "/artists", "/schools", "/listing-access"]) {
      expect(xml).toContain(`<loc>https://www.salsasegura.com/help${slug}</loc>`);
    }
  });
  it("includes approved event URLs with their actual update timestamp on the canonical host", () => {
    const xml = buildSitemapXml([
      { id: "123e4567-e89b-12d3-a456-426614174000", updated_at: "2026-08-25T11:32:00.000Z" },
      { id: "223e4567-e89b-12d3-a456-426614174000", slug: "friday-dance" },
      { id: "not-a-uuid", updated_at: "2026-08-25T11:32:00.000Z" },
    ]);

    expect(xml).toContain(
      "<loc>https://www.salsasegura.com/events/123e4567-e89b-12d3-a456-426614174000</loc><lastmod>2026-08-25T11:32:00.000Z</lastmod>"
    );
    expect(xml).toContain("<loc>https://www.salsasegura.com/events/friday-dance</loc></url>");
    expect(xml).not.toContain("/events/not-a-uuid");
    expect(xml).not.toContain("https://salsasegura.com/");
  });
  it("indexes canonical entity slugs once and never emits unsafe paths", () => {
    const entities = [
      { kind: "series", slug: "friday-social" },
      { kind: "organizer", slug: "dance-company" },
      { kind: "venue", slug: "dance-hall" },
      { kind: "school", slug: "boston-school" },
      { kind: "instructor", slug: "ana" },
      { kind: "city", slug: "miami" },
      { kind: "style", slug: "salsa" },
      { kind: "school", slug: "boston-school" },
      { kind: "venue", slug: '../private?x=<script>' },
      { kind: "constructor", slug: "inherited" },
    ];
    const xml = buildSitemapXml([], entities);
    for (const path of [
      "/series/friday-social", "/o/dance-company", "/v/dance-hall",
      "/s/boston-school", "/i/ana", "/cities/miami", "/styles/salsa",
    ]) expect(xml).toContain(`<loc>https://www.salsasegura.com${path}</loc>`);
    expect(xml.match(/\/s\/boston-school<\/loc>/g)).toHaveLength(1);
    expect(xml).not.toContain("<script>");
    expect(xml).not.toContain("../private");
    expect(xml).not.toContain("inherited");
  });
  it("never gives a pending or rejected submission a public entity or metro destination", () => {
    // A submission in review is not an entity and does not make a metro active:
    // neither the entity projection nor public_active_metros carries it.
    const entities = [
      { kind: "school", slug: "approved-school", status: "active" },
      { kind: "school", slug: "pending-school", status: "pending" },
      { kind: "venue", slug: "rejected-venue", status: "rejected" },
    ];
    // Only active metros are passed in; a city with no approved upcoming event
    // is absent from public_active_metros, so it cannot become a destination.
    const xml = buildSitemapXml([], entities, METROS.filter((metro) => metro.slug === "boston"));
    expect(xml).toContain("/s/approved-school");
    expect(xml).not.toContain("pending-school");
    expect(xml).not.toContain("rejected-venue");
    expect(xml).toContain("/events/boston");
    expect(xml).not.toContain("/events/new-york-city");
  });
  it("lists exactly the indexable routes that get prerendered, and leaves out noindex pages", () => {
    const events = [{ id: "123e4567-e89b-12d3-a456-426614174000", slug: "friday-dance" }];
    const entities = [{ kind: "dj", slug: "dj-ana" }];
    const xml = buildSitemapXml(events, entities, METROS);
    const listed = [...xml.matchAll(/<loc>https:\/\/www\.salsasegura\.com([^<]*)<\/loc>/g)].map((match) => match[1]);
    expect(listed).toEqual(buildRouteTable(routeMeta, events, entities, METROS).filter(isIndexable).map((route) => route.path));
    expect(listed).toEqual(expect.arrayContaining(["/", "/calendar", "/events/boston", "/discover", "/djs", "/dj/dj-ana", "/events/friday-dance"]));
    expect(listed).not.toContain("/submit");
    expect(listed).not.toContain("/lessons");
  });
});

describe("sitemap freshness and public-only URLs", () => {
  const approvedEvent = {
    id: "123e4567-e89b-12d3-a456-426614174000",
    slug: "friday-dance",
    status: "approved",
    updated_at: "2026-08-25T11:32:00+00:00",
  };

  it("prints the public update timestamp verbatim as lastmod", () => {
    const xml = buildSitemapXml([approvedEvent]);
    expect(xml).toContain(
      "<loc>https://www.salsasegura.com/events/friday-dance</loc><lastmod>2026-08-25T11:32:00+00:00</lastmod></url>"
    );
  });

  it("omits lastmod rather than inventing one", () => {
    const xml = buildSitemapXml([
      { id: "223e4567-e89b-12d3-a456-426614174000", status: "approved" },
      { id: "323e4567-e89b-12d3-a456-426614174000", status: "approved", updated_at: "not-a-date" },
    ]);
    expect(xml).toContain("<loc>https://www.salsasegura.com/events/223e4567-e89b-12d3-a456-426614174000</loc></url>");
    expect(xml).not.toContain("not-a-date");
    expect(xml).not.toContain("<lastmod>");
  });

  it("normalises a non-W3C timestamp and rejects blanks", () => {
    expect(lastmodTag("Tue, 25 Aug 2026 11:32:00 GMT")).toBe("<lastmod>2026-08-25T11:32:00.000Z</lastmod>");
    expect(lastmodTag("  ")).toBe("");
    expect(lastmodTag(null)).toBe("");
    expect(lastmodTag(1756121520000)).toBe("");
  });

  it("lists only approved events, never pending, rejected, archived or cancelled rows", () => {
    const events = ["pending", "rejected", "archived", "cancelled", "approved"].map((status, index) => ({
      id: `123e4567-e89b-12d3-a456-42661417400${index}`,
      slug: `status-${status}`,
      status,
    }));
    const eventPaths = listedPaths(buildSitemapXml(events)).filter((path) => path.startsWith("/events/status-"));
    expect(eventPaths).toEqual(["/events/status-approved"]);
  });

  it("never lists admin, host, auth or founder routes", () => {
    const listed = listedPaths(buildSitemapXml([approvedEvent], [{ kind: "venue", slug: "dance-hall" }]));
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.filter((path) => /^\/(admin|host|signin|auth|founders)(\/|$)/.test(path))).toEqual([]);
  });

  it("keeps entity URLs undated because the public directory exposes no timestamp", () => {
    const xml = buildSitemapXml([], [{ kind: "venue", slug: "dance-hall" }]);
    expect(xml).toContain("<loc>https://www.salsasegura.com/v/dance-hall</loc></url>");
    expect(xml).not.toContain("<lastmod>");
  });

  it("falls back to the stable routes with a warning when the public read fails", async () => {
    const warn = vi.fn();
    const rows = await collectPublicRows(async () => {
      throw new Error("Event query failed (503)");
    }, warn);

    expect(rows).toEqual({ events: [], entities: [], metros: [] });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("using stable routes only");
    expect(warn.mock.calls[0][0]).toContain("Event query failed (503)");

    const xml = buildSitemapXml(rows.events, rows.entities, rows.metros);
    expect(listedPaths(xml)).toContain("/calendar");
    expect(xml).not.toContain("<lastmod>");
  });

  it("lists one landing page per metro with approved upcoming events, and no empty metro", () => {
    const listed = listedPaths(buildSitemapXml([approvedEvent], [], METROS));
    const metroPaths = listed.filter((path) => path.startsWith("/events/"));
    expect(metroPaths).toEqual(["/events/boston", "/events/new-york-city", "/events/miami", "/events/friday-dance"]);
    expect(listed).not.toContain("/events/philadelphia");
    // public_active_metros exposes no update timestamp, so metro URLs carry no lastmod.
    expect(buildSitemapXml([], [], METROS)).toContain("<loc>https://www.salsasegura.com/events/miami</loc></url>");
  });
});
