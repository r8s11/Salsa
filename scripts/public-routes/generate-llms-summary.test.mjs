import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLlmsSummary } from "./generate-llms-summary.mjs";

const NOW = new Date("2026-12-11T17:00:00Z");
const UUID = "123e4567-e89b-12d3-a456-426614174000";

const metros = [
  { slug: "new-york-city", name: "New York City", upcoming_event_count: 2, next_event_at: "2026-12-12T01:00:00Z" },
];
const events = [
  { id: UUID, slug: "friday-social", status: "approved", event_date: "2026-12-12T01:00:00Z", title: "Friday Social", city: "new-york-city", location: "Blue Room" },
  { id: UUID, slug: "no-venue", status: "approved", event_date: "2026-12-13T01:00:00Z", title: "No Venue Social", city: "new-york-city", location: null },
  { id: UUID, slug: "pending-one", status: "pending", event_date: "2026-12-12T02:00:00Z", title: "Pending Social", city: "new-york-city", location: "Blue Room" },
  { id: UUID, slug: "past-one", status: "approved", event_date: "2026-12-10T01:00:00Z", title: "Past Social", city: "new-york-city", location: "Blue Room" },
];
const entities = [
  { kind: "venue", slug: "blue-room", status: "active" },
  { kind: "venue", slug: "grand-hall", status: "active" },
  { kind: "dj", slug: "dj-uno", status: "active" },
  { kind: "venue", slug: "draft-room", status: "draft" },
];

describe("buildLlmsSummary", () => {
  it("lists only approved upcoming events with their public URLs, dates and venues", () => {
    const summary = buildLlmsSummary({ events, entities, metros }, NOW);
    expect(summary).toContain("# Salsa Segura");
    expect(summary).toContain("[New York City events](https://www.salsasegura.com/events/new-york-city): 2 upcoming approved events");
    expect(summary).toContain("[Friday Social](https://www.salsasegura.com/events/friday-social): 2026-12-12 at Blue Room");
    expect(summary).toContain("[No Venue Social](https://www.salsasegura.com/events/no-venue): 2026-12-13");
    expect(summary).not.toContain("Pending Social");
    expect(summary).not.toContain("Past Social");
  });

  it("counts only active directory entries per kind", () => {
    const summary = buildLlmsSummary({ events, entities, metros }, NOW);
    expect(summary).toContain("## Directory");
    expect(summary).toContain("- Venue: 2 listed");
    expect(summary).toContain("- DJ: 1 listed");
  });

  it("never lists a private route", () => {
    const summary = buildLlmsSummary({ events, entities, metros }, NOW);
    for (const path of ["/admin", "/host", "/signin", "/auth", "/founders"]) {
      expect(summary).not.toContain(`salsasegura.com${path}`);
    }
  });

  it("still writes the stable frame with no dynamic rows", () => {
    const summary = buildLlmsSummary({}, NOW);
    expect(summary).toContain("[Calendar](https://www.salsasegura.com/calendar)");
    expect(summary).toContain("[Sitemap](https://www.salsasegura.com/sitemap.xml)");
  });
});

describe("robots.txt crawler policy", () => {
  const robots = readFileSync(resolve("public/robots.txt"), "utf8");

  it("names the AI crawlers that may read public pages and the private areas they must not", () => {
    for (const agent of ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "PerplexityBot"]) {
      expect(robots).toContain(`User-agent: ${agent}`);
    }
    for (const path of ["/admin/", "/host/", "/signin", "/auth/"]) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
  });

  it("names the llms.txt summary URL", () => {
    expect(robots).toContain("https://www.salsasegura.com/llms.txt");
  });
});
