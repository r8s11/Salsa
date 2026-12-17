import { describe, expect, it } from "vitest";
import type { DatabaseEvent } from "../features/events/model/types";
import {
  generateBreadcrumbStructuredData,
  generateEventStructuredData,
  generateWebSiteStructuredData,
} from "./seo";

const event: Pick<
  DatabaseEvent,
  "id" | "title" | "description" | "event_date" | "location" | "address" | "rsvp_link" | "price_type" | "price_amount"
> & { price_currency: string } = {
  id: "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
  title: "Havana Nights",
  description: "A real event description.",
  event_date: "2026-10-25T01:00:00.000Z",
  location: "Grand Ballroom",
  address: "288 Green St",
  rsvp_link: "https://tickets.example.com/havana",
  price_type: "paid",
  price_amount: 15,
  price_currency: "USD",
};

/** Parses a graph the builder emitted, and fails the test when it emitted none. */
function graph(value: string | null) {
  expect(typeof value).toBe("string");
  return JSON.parse(value as string);
}

describe("generateEventStructuredData", () => {
  it("does not identify Salsa Segura as the event host or performer", () => {
    const data = graph(generateEventStructuredData(event));

    expect(data).not.toHaveProperty("organizer");
    expect(data).not.toHaveProperty("performer");
    // One UTC instant, so the client block and the prerendered block match.
    expect(data.startDate).toBe("2026-10-25T01:00:00Z");
    expect(data.url).toBe("https://www.salsasegura.com/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c");
    expect(data.location).toMatchObject({ name: "Grand Ballroom" });
    expect(data.offers).toMatchObject({
      url: "https://tickets.example.com/havana",
      price: 15,
      priceCurrency: "USD",
    });
    expect(data.offers).not.toHaveProperty("availability");
  });

  it("does not invent a ticket offer for events without known pricing", () => {
    const data = graph(
      generateEventStructuredData({
        ...event,
        price_type: null,
        price_amount: null,
      })
    );

    expect(data).not.toHaveProperty("offers");
  });

  it.each([
    { image_url: "https://x.test/a.jpg" },
    { image_urls: ["https://x.test/a.jpg"] },
  ])("includes an event's only flyer in structured data: %j", (images) => {
    const data = graph(generateEventStructuredData({ ...event, ...images }));
    expect(data.image).toEqual(["https://x.test/a.jpg"]);
  });

  it("preserves the ordered flyer gallery", () => {
    const data = graph(
      generateEventStructuredData({
        ...event,
        image_urls: ["https://x.test/a.jpg", "https://x.test/b.jpg"],
      })
    );
    expect(data.image).toEqual(["https://x.test/a.jpg", "https://x.test/b.jpg"]);
  });

  it("does not invent artwork for an event without flyers", () => {
    expect(graph(generateEventStructuredData(event))).not.toHaveProperty("image");
  });

  it("emits nothing for an event without a usable start date", () => {
    expect(generateEventStructuredData({ ...event, event_date: "not a date" })).toBeNull();
  });

  it("cannot break out of its script tag", () => {
    const text = generateEventStructuredData({
      ...event,
      description: "</script><script>alert(1)</script>",
    });
    expect(text).not.toContain("</script>");
    expect(graph(text).description).toBe("</script><script>alert(1)</script>");
  });

  it("pins BreadcrumbList items to the real hierarchy", () => {
    const data = JSON.parse(
      generateBreadcrumbStructuredData([
        { name: "Home", url: "/" },
        { name: "Venues", url: "/venues" },
        { name: "Blue Room", url: "/v/blue-room" },
      ]) ?? "null"
    );
    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.salsasegura.com/" },
        { "@type": "ListItem", position: 2, name: "Venues", item: "https://www.salsasegura.com/venues" },
        { "@type": "ListItem", position: 3, name: "Blue Room", item: "https://www.salsasegura.com/v/blue-room" },
      ],
    });
  });

  it("emits no breadcrumb for an empty trail", () => {
    expect(generateBreadcrumbStructuredData([])).toBeNull();
  });

  it("pins WebSite SearchAction to the calendar q parameter", () => {
    const data = JSON.parse(generateWebSiteStructuredData());
    expect(data["@type"]).toBe("WebSite");
    expect(data.potentialAction).toEqual({
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: "https://www.salsasegura.com/calendar?q={search_term_string}" },
      "query-input": "required name=search_term_string",
    });
  });
});
