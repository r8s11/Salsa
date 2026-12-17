import { describe, expect, it } from "vitest";
import metroAliases from "../../api/src/lib/metroAliases.json";
import { resolveMetroSlug } from "../../src/features/metros/model/metro";
import { buildRouteTable, classRoutes, envFileValues, eventPath, isIndexable, isPastEvent, metroRoutes, routeMeta } from "./public-routes.mjs";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eventPublicPath } from "../../src/shared/seo/publicPaths.mjs";

// Rows shaped like public_active_metros. Every canonical alias target is active
// here, so each alias must land on exactly one indexable metro page.
const canonicalSlugs = [...new Set(Object.values(metroAliases))];
const activeMetros = (slugs) =>
  slugs.map((slug) => ({ slug, name: slug.replace(/-/g, " "), upcoming_event_count: 2, next_event_at: "2099-01-01T00:00:00Z" }));
const ACTIVE = activeMetros(canonicalSlugs);
const table = buildRouteTable(routeMeta, [], [], ACTIVE);

describe("build env", () => {
  it("lets .env.local win over .env, as Vite does", () => {
    // The prerendered HTML and the app must read one Supabase project.
    const dir = mkdtempSync(join(tmpdir(), "salsa-env-"));
    try {
      writeFileSync(join(dir, ".env"), "VITE_SUPABASE_URL=https://base.example\nSHARED=base\n");
      writeFileSync(join(dir, ".env.local"), "VITE_SUPABASE_URL=https://local.example\n");
      const values = envFileValues([".env", ".env.local"], dir);
      expect(values.VITE_SUPABASE_URL).toBe("https://local.example");
      expect(values.SHARED).toBe("base");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("metro landing routes", () => {
  it("gives every active metro exactly one indexable /events/<slug> page", () => {
    const metroPaths = table.filter((route) => route.type === "metro").map((route) => route.path);
    expect(new Set(metroPaths).size).toBe(metroPaths.length);
    for (const slug of canonicalSlugs) {
      const route = table.find((item) => item.path === `/events/${slug}`);
      expect(route?.type, slug).toBe("metro");
      expect(isIndexable(route), slug).toBe(true);
    }
  });

  it("canonicalises every alias in metroAliases.json onto its one active metro page", () => {
    const canonical = new Set(table.filter((route) => route.type === "metro").map((route) => route.metro));
    for (const alias of Object.keys(metroAliases)) {
      const slug = resolveMetroSlug(alias, ACTIVE);
      expect(slug, alias).toBe(metroAliases[alias]);
      expect(canonical.has(slug), alias).toBe(true);
      // The alias itself is never a second URL: the client redirects it to the canonical path.
      expect(table.some((route) => route.path === `/events/${alias}`), alias).toBe(false);
    }
  });

  it("keeps a registered metro without approved upcoming events out of the index", () => {
    const partial = buildRouteTable(routeMeta, [], [], activeMetros(["boston"]));
    expect(partial.some((route) => route.path === "/events/boston")).toBe(true);
    for (const slug of canonicalSlugs.filter((slug) => slug !== "boston")) {
      expect(partial.some((route) => route.path === `/events/${slug}`), slug).toBe(false);
    }
  });

  it("skips view rows with an unsafe slug or no name instead of inventing a URL", () => {
    expect(
      metroRoutes(routeMeta, [
        { slug: "../private", name: "Private" },
        { slug: "ok-city", name: "   " },
        { slug: "miami", name: "Miami" },
      ]).map((route) => route.path)
    ).toEqual(["/events/miami"]);
  });

  it("puts an event's UUID and slug forms on one sitemap URL", () => {
    const event = { id: "123e4567-e89b-42d3-a456-426614174000", slug: "noche-latina", status: "approved" };
    const table = buildRouteTable(routeMeta, [event], [], ACTIVE);
    const eventRoutes = table.filter((route) => route.type === "event");
    expect(eventRoutes.map((route) => route.path)).toEqual(["/events/noche-latina"]);
    expect(eventPath(event)).toBe(eventPublicPath(event));
    expect(table.some((route) => route.path === `/events/${event.id}`)).toBe(false);
    // A slug the build cannot route falls back to the UUID, the same URL the app canonicalises to.
    const unsafe = { ...event, slug: "Noche Latina" };
    expect(eventPath(unsafe)).toBe(`/events/${event.id}`);
    expect(eventPublicPath(unsafe)).toBe(`/events/${event.id}`);
  });

  it("drops a one-off event whose night has passed but keeps a weekly series", () => {
    const now = Date.parse("2026-12-17T12:00:00Z");
    const past = { id: "123e4567-e89b-42d3-a456-426614174000", slug: "old-night", status: "approved", event_date: "2026-11-01T23:00:00Z" };
    const weekly = { ...past, id: "223e4567-e89b-42d3-a456-426614174000", slug: "weekly-social", recurrence: "weekly" };
    const tonight = { ...past, id: "323e4567-e89b-42d3-a456-426614174000", slug: "tonight", event_date: "2026-12-17T20:00:00Z" };
    expect(isPastEvent(past, now)).toBe(true);
    expect(isPastEvent(weekly, now)).toBe(false);
    expect(isPastEvent(tonight, now)).toBe(false);
    const paths = buildRouteTable(routeMeta, [past, weekly, tonight], [], ACTIVE)
      .filter((route) => route.type === "event")
      .map((route) => route.path);
    expect(paths).toEqual(["/events/weekly-social", "/events/tonight"]);
  });

  it("uses the metro's own title and description, not the homepage's", () => {
    const page = metroRoutes(routeMeta, [
      { slug: "boston", name: "Boston", upcoming_event_count: 2, next_event_at: "2099-01-01T00:00:00Z" },
    ]).find((route) => route.metro === "boston");
    expect(page.title).toBe("Salsa & Bachata Events in Boston");
    expect(page.description).toBe("Find salsa, bachata, and Latin dance events in Boston. Browse local socials, classes, and workshops.");
  });
});

describe("classes near me routes", () => {
  const metro = (slug) => ({ slug, name: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()), upcoming_event_count: 2, next_event_at: "2099-01-01T00:00:00Z" });
  const event = (city, type, extra = {}) => ({ city, event_type: type, status: "approved", ...extra });

  it("creates a page only for a metro with an approved class or workshop", () => {
    const routes = classRoutes(
      routeMeta,
      [metro("boston"), metro("miami")],
      [event("boston", "social"), event("boston", "class"), event("miami", "concert")]
    );
    expect(routes.map((route) => route.path)).toEqual(["/events/boston/classes"]);
    expect(routes[0].title).toBe("Salsa & Bachata Classes in Boston");
  });

  it("counts a workshop and a multi-type event that includes a class", () => {
    const routes = classRoutes(
      routeMeta,
      [metro("boston"), metro("new-york-city")],
      [
        event("boston", "workshop"),
        event("new-york-city", "social", { event_types: ["social", "class"] }),
      ]
    );
    expect(routes.map((route) => route.path)).toEqual([
      "/events/boston/classes",
      "/events/new-york-city/classes",
    ]);
  });

  it("gives a metro with no classes no page, so nothing is indexable for it", () => {
    const table = buildRouteTable(routeMeta, [event("boston", "social")], [], [metro("boston")]);
    expect(table.some((route) => route.path === "/events/boston/classes")).toBe(false);
    expect(table.find((route) => route.path === "/events/boston")?.type).toBe("metro");
  });

  it("drops a class in a metro that has no active landing page", () => {
    expect(classRoutes(routeMeta, [], [event("boston", "class")])).toEqual([]);
  });

  it("ignores a non-approved class row", () => {
    const routes = classRoutes(
      routeMeta,
      [metro("boston")],
      [event("boston", "class", { status: "pending" })]
    );
    expect(routes).toEqual([]);
  });
});
