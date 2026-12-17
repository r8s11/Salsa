import { describe, expect, it } from "vitest";
import "temporal-polyfill/global";
import {
  STRUCTURED_DATA_ORIGIN,
  buildEventStructuredData,
  eventFlyerUrls,
  eventStartInstant,
  eventStructuredDataScript,
} from "./eventStructuredData.mjs";

const event = {
  title: "Havana Nights",
  description: "A real event description.",
  event_date: "2026-10-25T01:00:00.000Z",
  location: "Grand Ballroom",
  address: "288 Green St",
  rsvp_link: "https://tickets.example.com/havana",
  price_type: "paid",
  price_amount: 15,
  price_currency: "USD",
  image_url: "https://images.example.com/a.jpg",
  image_urls: ["https://images.example.com/a.jpg", "https://images.example.com/b.jpg"],
};

const path = "/events/havana-nights";

describe("buildEventStructuredData", () => {
  it("emits one complete DanceEvent with the canonical URL", () => {
    const graph = buildEventStructuredData(event, path);

    expect(graph).toMatchObject({
      "@context": "https://schema.org",
      "@type": "DanceEvent",
      name: "Havana Nights",
      description: "A real event description.",
      startDate: "2026-10-25T01:00:00Z",
      url: `${STRUCTURED_DATA_ORIGIN}${path}`,
      image: ["https://images.example.com/a.jpg", "https://images.example.com/b.jpg"],
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: {
        "@type": "Place",
        name: "Grand Ballroom",
        address: { "@type": "PostalAddress", streetAddress: "288 Green St" },
      },
      offers: { "@type": "Offer", url: "https://tickets.example.com/havana", price: 15, priceCurrency: "USD" },
    });
  });

  it("emits the linked organizer as an Organization with its public page", () => {
    const graph = buildEventStructuredData(
      {
        ...event,
        public_entities: { organizer: { kind: "organizer", name: "Havana Collective", slug: "havana-collective" } },
      },
      path
    );
    expect(graph?.organizer).toEqual({
      "@type": "Organization",
      name: "Havana Collective",
      url: `${STRUCTURED_DATA_ORIGIN}/o/havana-collective`,
    });
  });

  it("never turns a default into an offer: no currency, no duration, no end date", () => {
    const graph = buildEventStructuredData({ ...event, price_currency: null }, path);
    expect(graph).not.toHaveProperty("offers");
    expect(graph).not.toHaveProperty("endDate");
    expect(JSON.stringify(graph)).not.toContain("PT4H");
  });

  it("emits no public graph for a row that is not approved", () => {
    for (const status of ["pending", "rejected", "cancelled", "archived", "draft"]) {
      expect(buildEventStructuredData({ ...event, status }, path), status).toBeNull();
    }
    expect(buildEventStructuredData({ ...event, status: "approved" }, path)?.eventStatus).toBe(
      "https://schema.org/EventScheduled"
    );
  });

  it("omits every key the database does not hold", () => {
    const graph = buildEventStructuredData(
      {
        title: "Bare Night",
        event_date: "2026-10-25T01:00:00Z",
        location: "  ",
        address: null,
        rsvp_link: "javascript:alert(1)",
        price_type: null,
        price_amount: null,
        image_url: "data:text/html,x",
        image_urls: [],
      },
      null
    );

    expect(graph).toEqual({
      "@context": "https://schema.org",
      "@type": "DanceEvent",
      name: "Bare Night",
      startDate: "2026-10-25T01:00:00Z",
      eventStatus: "https://schema.org/EventScheduled",
    });
  });

  it("emits an offer only when the amount and the currency are both known", () => {
    const free = buildEventStructuredData(
      { ...event, price_type: "free", price_amount: null },
      path
    );
    expect(free?.offers).toMatchObject({ price: 0, priceCurrency: "USD" });

    const unknown = buildEventStructuredData(
      { ...event, price_type: "paid", price_amount: null },
      path
    );
    expect(unknown).not.toHaveProperty("offers");
  });

  it("refuses to publish a graph without a name or a usable start date", () => {
    expect(buildEventStructuredData({ ...event, title: " " }, path)).toBeNull();
    expect(buildEventStructuredData({ ...event, event_date: "not a date" }, path)).toBeNull();
  });

  it("caps and cleans flyers the way the database does", () => {
    expect(eventFlyerUrls(event)).toEqual([
      "https://images.example.com/a.jpg",
      "https://images.example.com/b.jpg",
    ]);
    expect(
      eventFlyerUrls({
        image_urls: [
          "https://x.test/1.jpg",
          "https://x.test/1.jpg",
          "javascript:alert(1)",
          "https://x.test/2.jpg",
          "https://x.test/3.jpg",
          "https://x.test/4.jpg",
          "https://x.test/5.jpg",
          "https://x.test/6.jpg",
        ],
      })
    ).toEqual([
      "https://x.test/1.jpg",
      "https://x.test/2.jpg",
      "https://x.test/3.jpg",
      "https://x.test/4.jpg",
      "https://x.test/5.jpg",
    ]);
  });

  it("formats the start as one UTC instant and rejects a broken date", () => {
    expect(eventStartInstant("2026-10-25T01:00:00.000Z")).toBe("2026-10-25T01:00:00Z");
    expect(eventStartInstant("2026-10-24T21:00:00-04:00")).toBe("2026-10-25T01:00:00Z");
    expect(eventStartInstant("not a date")).toBe("");
    expect(eventStartInstant(null)).toBe("");
  });
});

describe("eventStructuredDataScript", () => {
  it("cannot break out of its script tag", () => {
    const text = eventStructuredDataScript(
      { ...event, description: "</script><script>alert(1)</script>" },
      path
    );
    expect(text).not.toContain("</script>");
    expect(JSON.parse(text as string).description).toBe("</script><script>alert(1)</script>");
  });

  it("returns null instead of an empty block", () => {
    expect(eventStructuredDataScript({ title: "No date" }, path)).toBeNull();
  });
});
