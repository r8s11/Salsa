import { describe, expect, it } from "vitest";
import "temporal-polyfill/global";
import {
  EVENT_READINESS_RULES,
  evaluateEventReadiness,
  eventPublicFacts,
  eventTypeList,
  metroZone,
  resolveEventZone,
} from "./eventReadiness.mjs";
import type { EventReadinessResult } from "./eventReadiness.mjs";

const ID = "123e4567-e89b-42d3-a456-426614174000";

const night = (over = {}) => ({
  id: ID,
  slug: "friday-social",
  title: "Friday Social",
  description:
    "A weekly salsa and bachata social with a beginner class at the start and a full floor all night.",
  event_type: "social",
  event_types: ["social"],
  event_date: "2026-12-19T01:00:00.000Z",
  city: "new-york-city",
  location: "The Copper Room",
  address: "288 Green St",
  host: "Copper Room Events",
  image_url: "https://images.example.com/a.jpg",
  price_type: "free",
  price_amount: null,
  rsvp_link: "https://tickets.example.com/friday",
  public_entities: { venue: { slug: "copper-room" }, organizer: { slug: "copper-room-events" } },
  ...over,
});

const codes = (result: EventReadinessResult) =>
  [...result.blocking, ...result.advisory].map((finding) => finding.code);

describe("eventPublicFacts", () => {
  it("reads only public listing fields", () => {
    const facts = eventPublicFacts(night({ submitter_email: "private@example.com", contact_email: "x@y.z" }));
    expect(Object.keys(facts)).not.toContain("submitter_email");
    expect(JSON.stringify(facts)).not.toContain("private@example.com");
  });

  it("resolves the display zone event, then series, then venue, then metro", () => {
    expect(eventPublicFacts(night({ time_zone: "America/Chicago" })).timeZone).toBe("America/Chicago");
    expect(eventPublicFacts(night({ series_time_zone: "America/Los_Angeles" })).timeZone).toBe("America/Los_Angeles");
    expect(eventPublicFacts(night({ venue_time_zone: "Europe/London" })).timeZone).toBe("Europe/London");
    expect(eventPublicFacts(night()).timeZone).toBe("America/New_York");
  });

  it("keeps a numeric-string price as a number and anything else as unknown", () => {
    expect(eventPublicFacts(night({ price_type: "paid", price_amount: "15" })).priceAmount).toBe(15);
    expect(eventPublicFacts(night({ price_type: "paid", price_amount: "cheap" })).priceAmount).toBeNull();
    expect(eventPublicFacts(night({ price_type: "donation" })).priceType).toBeNull();
  });

  it("counts a flyer value that cannot be used instead of silently dropping it", () => {
    const facts = eventPublicFacts(night({ image_url: "javascript:alert(1)", image_urls: null }));
    expect(facts.flyers).toEqual([]);
    expect(facts.invalidFlyerCount).toBe(1);
  });
});

describe("resolveEventZone", () => {
  it("reports an invalid explicit zone instead of falling through to the metro", () => {
    expect(resolveEventZone(night({ time_zone: "Mars/Olympus" }))).toEqual({
      value: null,
      source: null,
      invalid: { value: "Mars/Olympus", source: "event" },
    });
  });

  it("rejects a bare offset, which does not follow daylight saving", () => {
    expect(resolveEventZone(night({ time_zone: "-05:00" })).invalid?.value).toBe("-05:00");
  });

  it("leaves an unmapped metro unresolved rather than guessing UTC", () => {
    expect(resolveEventZone(night({ city: "atlantis" }))).toEqual({ value: null, source: null });
    expect(metroZone("atlantis")).toBeNull();
  });
});

describe("eventTypeList", () => {
  it("prefers the multi-type selection, then the single type", () => {
    expect(eventTypeList({ event_type: "social", event_types: ["class", "social"] })).toEqual(["class", "social"]);
    expect(eventTypeList({ event_type: "concert", event_types: [] })).toEqual(["concert"]);
    expect(eventTypeList({})).toEqual([]);
  });
});

describe("evaluateEventReadiness", () => {
  it("is ready for a complete event, with only advisory findings", () => {
    const result = evaluateEventReadiness(night());
    expect(result.ready).toBe(true);
    expect(result.blocking).toEqual([]);
    // No event column stores an end time, so that stays an advisory note.
    expect(codes(result)).toContain("end_time_unknown");
    expect(EVENT_READINESS_RULES.end_time_unknown.severity).toBe("advisory");
  });

  it("blocks a missing title and never duplicates the code", () => {
    const result = evaluateEventReadiness(night({ title: "   " }));
    expect(result.ready).toBe(false);
    expect(codes(result).filter((code) => code === "title_missing")).toHaveLength(1);
  });

  it("blocks an unreadable date and accepts a real instant", () => {
    expect(codes(evaluateEventReadiness(night({ event_date: "next friday" })))).toContain("date_invalid");
    expect(codes(evaluateEventReadiness(night({ event_date: "2026-12-19T01:00:00Z" })))).not.toContain("date_invalid");
  });

  it("blocks a missing city and a missing place, and accepts an address alone", () => {
    expect(codes(evaluateEventReadiness(night({ city: "" })))).toContain("city_missing");
    expect(codes(evaluateEventReadiness(night({ location: "", address: "" })))).toContain("place_missing");
    expect(codes(evaluateEventReadiness(night({ location: "" })))).not.toContain("place_missing");
  });

  it("blocks a record with no public route only when the route is required", () => {
    expect(codes(evaluateEventReadiness({ title: "Draft" }))).toContain("canonical_path_missing");
    expect(
      codes(evaluateEventReadiness({ title: "Draft" }, { requireCanonicalPath: false }))
    ).not.toContain("canonical_path_missing");
  });

  it("blocks an invalid stored zone but only advises when the zone is unresolved", () => {
    expect(codes(evaluateEventReadiness(night({ time_zone: "Nowhere/City" })))).toContain("time_zone_invalid");
    const unresolved = evaluateEventReadiness(night({ city: "atlantis" }));
    expect(unresolved.ready).toBe(true);
    expect(codes(unresolved)).toContain("time_zone_unresolved");
  });

  it("advises on an empty or very short description and never blocks for it", () => {
    for (const description of ["", "Dance night"]) {
      const result = evaluateEventReadiness(night({ description }));
      expect(result.ready).toBe(true);
      expect(codes(result)).toContain(description ? "description_weak" : "description_missing");
    }
  });

  it("keeps unknown optional facts advisory: no price, no flyer, no host", () => {
    const result = evaluateEventReadiness(
      night({ price_type: null, image_url: null, host: null, public_entities: null })
    );
    expect(result.ready).toBe(true);
    for (const code of ["price_missing", "image_missing", "organizer_missing", "venue_link_missing"]) {
      expect(codes(result)).toContain(code);
    }
  });

  it("advises a paid event without an amount, and clears it with one", () => {
    expect(codes(evaluateEventReadiness(night({ price_type: "paid" })))).toContain("price_amount_missing");
    expect(codes(evaluateEventReadiness(night({ price_type: "paid", price_amount: 10 })))).not.toContain(
      "price_amount_missing"
    );
  });

  it("reports an unusable flyer value instead of also claiming there is no flyer", () => {
    const result = evaluateEventReadiness(night({ image_url: "not a url", image_urls: null }));
    expect(codes(result)).toContain("image_invalid");
    expect(codes(result)).not.toContain("image_missing");
  });

  it("advises a weak or placeholder title", () => {
    for (const title of ["Hi", "Untitled Event", "TBD"]) {
      const result = evaluateEventReadiness(night({ title }));
      expect(result.ready, title).toBe(true);
      expect(codes(result), title).toContain("title_weak");
    }
  });

  it("advises an RSVP link that is not http(s)", () => {
    expect(codes(evaluateEventReadiness(night({ rsvp_link: "tickets.example.com" })))).toContain("rsvp_link_invalid");
  });

  it("carries severity, field, message and correction on every finding", () => {
    const result = evaluateEventReadiness({ title: "", city: "", location: "" }, { requireCanonicalPath: false });
    for (const finding of result.findings) {
      expect(finding.severity).toMatch(/^(blocking|advisory)$/);
      expect(finding.code in EVENT_READINESS_RULES).toBe(true);
      expect(EVENT_READINESS_RULES[finding.code].field).toBe(finding.field);
      expect(finding.message.length).toBeGreaterThan(0);
      expect(finding.correction.length).toBeGreaterThan(0);
    }
    expect(result.blocking.every((finding) => finding.severity === "blocking")).toBe(true);
    expect(result.advisory.every((finding) => finding.severity === "advisory")).toBe(true);
  });

  it("is deterministic: the same event gives the same result", () => {
    expect(evaluateEventReadiness(night())).toEqual(evaluateEventReadiness(night()));
  });
});
