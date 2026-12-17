// Publication freshness: an event's approval, edit, cancellation or reschedule
// reaches the public outputs only through the existing build-time snapshot,
// and every output derives from the same public row. These tests pin the
// mechanism (no parallel scheduler exists) and the propagation of an edit.
import { describe, expect, it } from "vitest";
import { buildRouteTable, routeMeta } from "./public-routes.mjs";
import { buildSitemapXml } from "./generate-sitemap.mjs";
import { buildLlmsSummary } from "./generate-llms-summary.mjs";
import { eventPageHead } from "../../src/shared/seo/eventPageMeta.mjs";
import { buildEventStructuredData } from "../../src/shared/seo/eventStructuredData.mjs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ID = "123e4567-e89b-42d3-a456-426614174000";
const NOW = new Date("2026-12-17T12:00:00Z");
const metros = [{ slug: "new-york-city", name: "New York City", upcoming_event_count: 1, next_event_at: "2099-01-01T00:00:00Z" }];

const row = (over = {}) => ({
  id: ID,
  slug: "friday-social",
  title: "Friday Social",
  description: "A salsa and bachata social with a beginner class at the start.",
  event_type: "social",
  event_types: ["social"],
  event_date: "2099-01-01T00:00:00Z",
  city: "new-york-city",
  location: "The Copper Room",
  status: "approved",
  updated_at: "2026-12-16T10:00:00Z",
  ...over,
});

const outputs = (event) => {
  const head = eventPageHead(event, { now: NOW.getTime() });
  return {
    head,
    sitemap: buildSitemapXml([event], [], metros),
    llms: buildLlmsSummary({ events: [event], metros }, NOW),
    graph: buildEventStructuredData(event, head.path),
    routes: buildRouteTable(routeMeta, [event], [], metros, NOW.getTime()).map((route) => route.path),
  };
};

describe("publication freshness", () => {
  it("carries an edit into every output, from the one public row", () => {
    const before = outputs(row());
    const after = outputs(row({ title: "Friday Social: Bachata Night", event_date: "2099-02-01T00:00:00Z", updated_at: "2026-12-17T09:00:00Z" }));
    expect(before.head.title).not.toBe(after.head.title);
    expect(after.llms).toContain("Friday Social: Bachata Night");
    expect(before.sitemap).toContain("<lastmod>2026-12-16T10:00:00Z</lastmod>");
    expect(after.sitemap).toContain("<lastmod>2026-12-17T09:00:00Z</lastmod>");
    expect(before.graph?.startDate).toBe("2099-01-01T00:00:00Z");
    expect(after.graph?.startDate).toBe("2099-02-01T00:00:00Z");
  });

  it("withdraws a cancelled event from every output on the next build", () => {
    const output = outputs(row({ status: "cancelled" }));
    expect(output.routes).not.toContain("/events/friday-social");
    expect(output.sitemap).not.toContain("/events/friday-social");
    expect(output.llms).not.toContain("Friday Social");
    expect(output.head.robots).toBe("noindex, follow");
    expect(output.graph).toBeNull();
  });

  it("has one rebuild mechanism, the postbuild snapshot, and no second scheduler", () => {
    const pkg = JSON.parse(readFileSync(resolve("package.json"), "utf8"));
    expect(pkg.scripts.postbuild).toContain("generate-sitemap.mjs");
    expect(pkg.scripts.postbuild).toContain("generate-llms-summary.mjs");
    expect(pkg.scripts.postbuild).toContain("prerender-routes.mjs");
    // The deploy workflow rebuilds on every push to main; nothing else schedules it.
    const workflow = readFileSync(resolve(".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"), "utf8");
    expect(workflow).toMatch(/push:\s*\n\s*branches:\s*\n\s*- main/);
    expect(workflow).not.toMatch(/schedule:/);
  });

  it("documents that freshness is a build-time snapshot with bounded staleness", () => {
    const runbook = readFileSync(resolve("docs/operations/seo-and-itineraries.md"), "utf8");
    expect(runbook).toMatch(/build-time snapshot/i);
    expect(runbook).toMatch(/rebuild on a schedule or when events are\s+approved/i);
  });
});
