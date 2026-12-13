import { describe, expect, it } from "vitest";
import { buildEmbedHtml, buildEmbedIndex, embedSnippet, selectEmbedEvents, usableEvent } from "./generate-embed.mjs";

const NOW = Date.parse("2026-12-12T00:00:00Z");
const event = (over = {}) => ({
  id: "11111111-1111-4111-8111-111111111111",
  slug: "friday-salsa",
  status: "approved",
  title: "Friday Salsa Social",
  event_date: "2099-01-01T00:00:00Z",
  event_time: "8:00 PM",
  event_type: "social",
  event_types: ["social"],
  location: "Somewhere Hall",
  address: "1 Main St",
  city: "boston",
  price_type: "free",
  price_amount: null,
  ...over,
});

describe("selectEmbedEvents", () => {
  it("keeps approved upcoming events of the requested city, soonest first", () => {
    const chosen = selectEmbedEvents(
      [
        event({ id: "22222222-2222-4222-8222-222222222222", slug: "later", event_date: "2099-02-01T00:00:00Z" }),
        event({ id: "33333333-3333-4333-8333-333333333333", slug: "sooner", event_date: "2099-01-05T00:00:00Z" }),
      ],
      "boston",
      NOW
    );
    expect(chosen.map((row) => row.slug)).toEqual(["sooner", "later"]);
  });

  it("never shows a pending, rejected, archived or cancelled event", () => {
    const rows = ["pending", "rejected", "archived", "cancelled"].map((status) =>
      event({ status, id: `4444444-4444-4444-8444-444444444444`, slug: status })
    );
    expect(selectEmbedEvents(rows, "boston", NOW)).toEqual([]);
  });

  it("drops past events and rows without a title or a valid date", () => {
    const rows = [
      event({ id: "88888888-8888-4888-8888-888888888888", event_date: "2020-01-01T00:00:00Z" }),
      event({ id: "99999999-9999-4999-8999-999999999999", event_date: "not-a-date" }),
      event({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", title: "   " }),
      event({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }),
    ];
    expect(selectEmbedEvents(rows, "boston", NOW).map((row) => row.slug)).toEqual(["friday-salsa"]);
  });

  it("keeps another city's events out of the embed", () => {
    expect(selectEmbedEvents([event({ city: "new-york-city" })], "boston", NOW)).toEqual([]);
  });

  it("caps the list", () => {
    const rows = Array.from({ length: 10 }, (_, index) =>
      event({
        id: `cccccccc-cccc-4ccc-8ccc-cccccccccc${index.toString().padStart(2, "0")}`,
        slug: `e${index}`,
        event_date: `2099-01-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
      })
    );
    expect(selectEmbedEvents(rows, "boston", NOW, 3)).toHaveLength(3);
  });

  it("returns an empty list for no data", () => {
    expect(selectEmbedEvents([], "boston", NOW)).toEqual([]);
    expect(selectEmbedEvents(undefined, "boston", NOW)).toEqual([]);
  });

  it("agrees with usableEvent on the boundary", () => {
    expect(usableEvent(event({ event_date: new Date(NOW).toISOString() }), NOW)).toBe(true);
    expect(usableEvent(event({ event_date: new Date(NOW - 1).toISOString() }), NOW)).toBe(false);
  });
});

describe("buildEmbedHtml", () => {
  const page = (events) => buildEmbedHtml({ metroSlug: "boston", metroName: "Boston", events });

  it("renders an honest empty state with no list", () => {
    const html = page([]);
    expect(html).toContain("No upcoming public events are listed for Boston right now.");
    expect(html).not.toContain('class="sse-list"');
  });

  it("renders populated events with an absolute Salsa Segura link", () => {
    const html = page([event({ slug: "friday-salsa" })]);
    expect(html).toContain('class="sse-list"');
    expect(html).toContain('href="https://www.salsasegura.com/events/friday-salsa"');
    expect(html).toContain("Free");
    expect(html).toContain('rel="noopener"');
  });

  it("escapes event text instead of injecting markup", () => {
    const html = page([event({ title: '<img src=x onerror="alert(1)">' })]);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });

  it("links the full calendar and stays accessible", () => {
    const html = page([]);
    expect(html).toContain('href="https://www.salsasegura.com/events/boston"');
    expect(html).toContain('<main class="sse" aria-labelledby="sse-heading">');
    expect(html).toContain('<h1 id="sse-heading">Boston salsa &amp; bachata</h1>');
    expect(html).toContain('name="viewport"');
    expect(html).toContain("prefers-reduced-motion");
  });

  it("loads no scripts or third-party tracking", () => {
    const html = page([event()]);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toContain("http://");
    const thirdParty = [...html.matchAll(/https?:\/\/([^/"'\s)]+)/g)].map((match) => match[1]);
    expect(new Set(thirdParty)).toEqual(new Set(["www.salsasegura.com"]));
  });

  it("refuses a missing city name", () => {
    expect(() => buildEmbedHtml({ metroSlug: "boston", metroName: " ", events: [] })).toThrow(/metro name/);
  });
});

describe("embedSnippet and index", () => {
  it("builds a fixed-frame iframe with no tracking parameters", () => {
    const snippet = embedSnippet("boston", { height: 400 });
    expect(snippet).toContain('src="https://www.salsasegura.com/embed/boston.html"');
    expect(snippet).toContain('height="400"');
    expect(snippet).toContain('title="Salsa Segura dance events"');
    expect(snippet).toContain("loading=\"lazy\"");
    expect(snippet).not.toContain("utm_");
  });

  it("lists one entry per metro in the plain-text index", () => {
    const index = buildEmbedIndex([{ slug: "boston", name: "Boston", count: 1 }, { slug: "new-york-city", name: "New York City", count: 0 }]);
    expect(index).toContain("Boston: https://www.salsasegura.com/embed/boston.html");
    expect(index).toContain("New York City: https://www.salsasegura.com/embed/new-york-city.html");
    expect(index.match(/<iframe/g)).toHaveLength(2);
  });
});
