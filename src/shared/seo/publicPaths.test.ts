import { describe, expect, it } from "vitest";
import { canonicalSlugSegment, entityPublicPath, eventPublicPath, isSafeSlug } from "./publicPaths.mjs";

const EVENT_ID = "123e4567-e89b-42d3-a456-426614174000";

describe("event canonical path", () => {
  it("gives the UUID form and the slug form one canonical URL", () => {
    expect(eventPublicPath({ id: EVENT_ID, slug: "noche-latina" })).toBe("/events/noche-latina");
    expect(eventPublicPath({ id: EVENT_ID, slug: "noche-latina" })).toBe("/events/noche-latina");
  });

  it("falls back to the UUID when the slug cannot be routed", () => {
    for (const slug of [undefined, null, "", "Noche Latina", "noche/latina", "ñ"]) {
      expect(eventPublicPath({ id: EVENT_ID, slug }), String(slug)).toBe(`/events/${EVENT_ID}`);
    }
  });

  it("returns no canonical when the row has no routable id", () => {
    expect(eventPublicPath({ id: "missing", slug: "noche-latina" })).toBeNull();
    expect(eventPublicPath(null)).toBeNull();
  });
});

describe("entity canonical path", () => {
  it("canonicalises a differently cased path onto the stored slug", () => {
    const stored = { kind: "venue", slug: "havana-club" };
    expect(entityPublicPath("v", stored.slug)).toBe("/v/havana-club");
    // The segment is lowercased before the lookup, so /v/Havana-Club resolves to this URL.
    expect(entityPublicPath("v", canonicalSlugSegment("Havana-Club"))).toBe("/v/havana-club");
  });

  it("returns no canonical for a slug the build skips", () => {
    for (const slug of ["", "Bad Slug", "../private", null, undefined]) {
      expect(entityPublicPath("v", slug), String(slug)).toBeNull();
    }
    expect(entityPublicPath("", "havana-club")).toBeNull();
  });
});

describe("canonicalSlugSegment", () => {
  it("lowercases a slug but keeps an event UUID as stored", () => {
    expect(canonicalSlugSegment("  Noche-Latina ")).toBe("noche-latina");
    expect(canonicalSlugSegment(EVENT_ID.toUpperCase())).toBe(EVENT_ID.toUpperCase());
    expect(canonicalSlugSegment(null)).toBe("");
  });

  it("agrees with the slug rule the build uses", () => {
    expect(isSafeSlug("havana-club")).toBe(true);
    expect(isSafeSlug("Havana Club")).toBe(false);
  });
});
