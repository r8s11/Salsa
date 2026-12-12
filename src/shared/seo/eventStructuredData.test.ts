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

  it("emits a free offer only when the price is known", () => {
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
