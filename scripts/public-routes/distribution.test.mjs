// Regression coverage for search distribution: only an approved, eligible
// public event may reach the sitemap, the prerendered route table, llms.txt
// or a public Event graph, and no private submission field may appear in any
// of them. Reuses the real builders; no separate checker.
import { describe, expect, it } from "vitest";
import { buildRouteTable, eventPath, routeMeta } from "./public-routes.mjs";
import { buildSitemapXml } from "./generate-sitemap.mjs";
import { buildLlmsSummary } from "./generate-llms-summary.mjs";
import { eventPageHead } from "../../src/shared/seo/eventPageMeta.mjs";
import { buildEventStructuredData } from "../../src/shared/seo/eventStructuredData.mjs";

const ID = "123e4567-e89b-42d3-a456-426614174000";
const FUTURE = "2099-01-01T00:00:00Z";
const NOW = new Date("2026-12-17T12:00:00Z");

// Shaped like one public_events row: public listing fields plus the private
// values that must never be distributed.
const row = (over = {}) => ({
  id: ID,
  slug: "friday-social",
  title: "Friday Social",
  description: "A salsa and bachata social with a beginner class at the start.",
  event_type: "social",
  event_types: ["social"],
  event_date: FUTURE,
  city: "new-york-city",
  location: "The Copper Room",
  address: "288 Green St",
  host: "Copper Room Events",
  image_url: "https://images.example.com/a.jpg",
  price_type: "free",
  status: "approved",
  updated_at: "2026-12-16T10:00:00Z",
  submitter_email: "private@example.com",
  contact_email: "contact@example.com",
  internal_note: "moderator only",
  rejection_message: "not for you",
  ...over,
});

const metros = [
  { slug: "new-york-city", name: "New York City", upcoming_event_count: 1, next_event_at: FUTURE },
];

const everyOutput = (event) => {
  const head = eventPageHead(event, { now: NOW.getTime() });
  const graph = buildEventStructuredData(event, head.path);
  return {
    sitemap: buildSitemapXml([event], [], metros),
    routes: buildRouteTable(routeMeta, [event], [], metros, NOW.getTime()).map((route) => route.path),
    llms: buildLlmsSummary({ events: [event], metros }, NOW),
    head,
    graph: graph ? JSON.stringify(graph) : "",
  };
};

describe("non-public events stay out of search distribution", () => {
  for (const status of ["pending", "rejected", "cancelled", "archived", "draft", "withdrawn"]) {
    it(`excludes a ${status} event from every public output`, () => {
      const event = row({ status });
      const output = everyOutput(event);
      expect(eventPath(event)).toBeNull();
      expect(output.sitemap).not.toContain("/events/friday-social");
      expect(output.routes).not.toContain("/events/friday-social");
      expect(output.llms).not.toContain("Friday Social");
      // No public head, so no canonical and noindex; and no public graph.
      expect(output.head.canonical).toBeUndefined();
      expect(output.head.robots).toBe("noindex, follow");
      expect(output.graph).toBe("");
    });
  }

  it("keeps an approved event in every output as the positive control", () => {
    const output = everyOutput(row());
    expect(output.sitemap).toContain("/events/friday-social");
    expect(output.routes).toContain("/events/friday-social");
    expect(output.llms).toContain("Friday Social");
    expect(output.head.canonical).toBe("https://www.salsasegura.com/events/friday-social");
    expect(output.head.robots).toBe("index, follow");
    expect(JSON.parse(output.graph).name).toBe("Friday Social");
  });

  it("drops an expired one-off event from the index while keeping its page reachable", () => {
    const past = row({ event_date: "2026-01-02T01:00:00Z" });
    const output = everyOutput(past);
    expect(output.sitemap).not.toContain("/events/friday-social");
    expect(output.routes).not.toContain("/events/friday-social");
    expect(output.llms).not.toContain("Friday Social");
    expect(output.head.robots).toBe("noindex, follow");
    // The URL still exists, so the canonical is not withdrawn from a page that is.
    expect(output.head.canonical).toContain("/events/friday-social");
  });

  it("keeps a weekly series listed past one of its dates, like the build does", () => {
    const weekly = row({ event_date: "2026-01-02T01:00:00Z", recurrence: "weekly" });
    expect(buildRouteTable(routeMeta, [weekly], [], metros, NOW.getTime()).map((route) => route.path)).toContain(
      "/events/friday-social"
    );
  });

  it("never distributes a private submission field", () => {
    const output = everyOutput(row());
    for (const value of ["private@example.com", "contact@example.com", "moderator only", "not for you"]) {
      expect(output.sitemap).not.toContain(value);
      expect(output.llms).not.toContain(value);
      expect(output.graph).not.toContain(value);
      expect(JSON.stringify(output.head)).not.toContain(value);
    }
  });

  it("represents a cancelled event accurately under the existing policy", () => {
    // The public projection exposes only approved events, so a cancelled row is
    // not public at all: it is excluded, not shown with a cancelled label.
    const cancelled = row({ status: "cancelled" });
    expect(eventPath(cancelled)).toBeNull();
    expect(buildLlmsSummary({ events: [cancelled], metros }, NOW)).not.toContain("Friday Social");
  });
});
