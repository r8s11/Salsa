import { describe, expect, it, vi } from "vitest";
import ICAL from "ical.js";
import metroTimeZones from "./metroTimeZones.json" with { type: "json" };
import { createIcsFeed } from "./icsFeedHandler.mjs";
import { hasVTimeZoneBlock } from "./icsFeed.mjs";

const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "public-anon-key" };
const origin = "https://www.salsasegura.com";

// 20:00 UTC is 16:00 in New York on 2026-07-01 (EDT, UTC-4).
const eventRow = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "friday-social-mambo",
  title: 'Fri night: Salsa, Bachata; "new" <venue>',
  description: "Line one\nLine two, with commas; and semicolons",
  event_type: "social",
  event_date: "2026-07-01T20:00:00.000Z",
  location: "The Hall",
  address: "123 Main St, Brooklyn",
  updated_at: "2026-06-20T10:00:00.000Z",
  // Fields no feed select ever requests; a stub can still return them, so the
  // writer must ignore anything outside its allowlist.
  host: "Private Host Name",
  contact_email: "organizer-secret@example.com",
  contact_instagram: "@secretinstagram",
  organizer_id: "organizer-uuid",
  artist_id: "artist-uuid",
  rsvp_link: "https://rsvp.example.com/private",
  gallery: ["https://img.example.com/poster.jpg"],
};

function request(path, { original } = {}) {
  return {
    url: `https://untrusted.example${path}`,
    headers: new Headers(original ? { "x-ms-original-url": original } : {}),
  };
}

function setup({ metros, events, metroFailure, eventFailure, settings = {}, logs } = {}) {
  const fetchImpl = vi.fn(async (input) => {
    const url = new URL(input);
    expect(url.origin).toBe(env.SUPABASE_URL);
    if (url.pathname === "/rest/v1/metros") {
      if (metroFailure) return { ok: false, status: 503, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => metros ?? [{ slug: "new-york-city", name: "New York City" }] };
    }
    if (url.pathname === "/rest/v1/public_events") {
      if (eventFailure) return { ok: false, status: 503, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => events ?? [eventRow] };
    }
    throw new Error(`Unexpected request: ${url.pathname}`);
  });
  const handler = createIcsFeed({ fetchImpl, env: { ...env, ...settings }, logs });
  return { handler, fetchImpl };
}

const parse = (body) => new ICAL.Component(ICAL.parse(body));

describe("icsFeed", () => {
  it("serves an importable calendar with display-zone times and stable UIDs", async () => {
    const { handler } = setup();
    const first = await handler(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    expect(first.status).toBe(200);
    expect(first.headers["Content-Type"]).toBe("text/calendar; charset=utf-8");
    expect(first.headers["Cache-Control"]).toBe("public, max-age=300");

    const calendar = parse(first.body);
    expect(calendar.name).toBe("vcalendar");
    expect(calendar.getFirstPropertyValue("version")).toBe("2.0");
    expect(calendar.getFirstPropertyValue("x-wr-timezone")).toBe("America/New_York");
    const vevents = calendar.getAllSubcomponents("vevent");
    expect(vevents).toHaveLength(1);
    const dtstart = vevents[0].getFirstProperty("dtstart");
    expect(dtstart.getParameter("tzid")).toBe("America/New_York");
    expect(dtstart.getFirstValue().toString()).toBe("2026-07-01T16:00:00");
    expect(vevents[0].getFirstProperty("dtend").getFirstValue().toString()).toBe("2026-07-01T20:00:00");
    expect(vevents[0].getFirstPropertyValue("summary")).toBe(eventRow.title);
    expect(vevents[0].getFirstPropertyValue("description")).toBe(eventRow.description);
    expect(first.body).toContain(`URL:${origin}/events/friday-social-mambo`);
    expect(first.body).toContain("LOCATION:The Hall\\, 123 Main St\\, Brooklyn");
    expect(first.body).toContain("CATEGORIES:social");
    expect(first.body).toContain("LAST-MODIFIED:20260620T100000Z");
    expect(first.body).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);

    const second = await handler(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    const uidOf = (body) => body.split("\r\n").find((line) => line.startsWith("UID:"));
    expect(uidOf(second.body)).toBe(uidOf(first.body));
    expect(uidOf(first.body)).toBe(`UID:${eventRow.id}@salsasegura.com`);
  });

  it("keeps every physical line within 75 octets", async () => {
    const long = { ...eventRow, description: `${"words and commas, ".repeat(40)} end` };
    const { handler } = setup({ events: [long] });
    const response = await handler(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    expect(response.status).toBe(200);
    for (const line of response.body.split("\r\n")) {
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    }
    expect(parse(response.body).getAllSubcomponents("vevent")).toHaveLength(1);
  });

  it("emits no host, contact, organizer, artist or rsvp data", async () => {
    const { handler, fetchImpl } = setup();
    const response = await handler(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    expect(response.status).toBe(200);
    for (const secret of [
      eventRow.host, eventRow.contact_email, eventRow.contact_instagram,
      eventRow.organizer_id, eventRow.artist_id, eventRow.rsvp_link, ...eventRow.gallery,
    ]) {
      expect(response.body).not.toContain(secret);
    }
    const eventsCall = fetchImpl.mock.calls.find(([input]) => new URL(input).pathname === "/rest/v1/public_events");
    const select = new URL(eventsCall[0]).searchParams.get("select");
    expect(select).toBe("id,slug,title,description,event_type,event_date,location,address,updated_at");
    expect(select).not.toMatch(/host|contact|organizer|artist|gallery|rsvp|submit/i);
    // Only approved, upcoming rows: cancelled or unapproved events leave the view.
    const params = new URL(eventsCall[0]).searchParams;
    expect(params.get("status")).toBe("eq.approved");
    expect(params.get("city")).toBe("eq.new-york-city");
    expect(params.get("event_date")).toMatch(/^gte\./);
  });

  it("resolves metro aliases and rejects unknown metros", async () => {
    const { handler, fetchImpl } = setup();
    const aliased = await handler(request("/feeds/nyc.ics"), { error: vi.fn() });
    expect(aliased.status).toBe(200);
    expect(aliased.body).toContain("X-WR-CALNAME:New York City salsa and bachata events");
    const eventsCall = fetchImpl.mock.calls.find(([input]) => new URL(input).pathname === "/rest/v1/public_events");
    expect(new URL(eventsCall[0]).searchParams.get("city")).toBe("eq.new-york-city");

    const unknown = setup({ metros: [] });
    const missing = await unknown.handler(request("/feeds/nowhere.ics"), { error: vi.fn() });
    expect(missing.status).toBe(404);
    expect(missing.headers["Cache-Control"]).toBe("no-store");

    const badPath = await handler(request("/feeds/new-york-city"), { error: vi.fn() });
    expect(badPath.status).toBe(404);
  });

  it("accepts the original URL from the rewrite header", async () => {
    const { handler } = setup({ metros: [{ slug: "boston", name: "Boston" }] });
    const response = await handler(
      { url: `${origin}/api/ics-feed`, headers: new Headers({ "x-ms-original-url": `${origin}/feeds/boston.ics` }) },
      { error: vi.fn() }
    );
    expect(response.status).toBe(200);
    expect(response.body).toContain("X-WR-TIMEZONE:America/New_York");
  });

  it("returns an empty but valid calendar when no events are upcoming", async () => {
    const { handler } = setup({ events: [] });
    const response = await handler(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    expect(response.status).toBe(200);
    expect(response.body).toContain("BEGIN:VCALENDAR");
    expect(response.body).not.toContain("BEGIN:VEVENT");
    expect(parse(response.body).getAllSubcomponents("vevent")).toHaveLength(0);
  });

  it("fails closed with no-store when settings or upstream break", async () => {
    const logs = { error: vi.fn() };
    const missingSettings = createIcsFeed({ env: {}, fetchImpl: vi.fn(), logs });
    const noSettings = await missingSettings(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    expect(noSettings.status).toBe(503);
    expect(noSettings.headers["Cache-Control"]).toBe("no-store");

    const metroDown = setup({ metroFailure: true, logs });
    const metroResponse = await metroDown.handler(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    expect(metroResponse.status).toBe(503);
    expect(metroResponse.headers["Cache-Control"]).toBe("no-store");

    const eventsDown = setup({ eventFailure: true, logs });
    const eventsResponse = await eventsDown.handler(request("/feeds/new-york-city.ics"), { error: vi.fn() });
    expect(eventsResponse.status).toBe(503);
    expect(eventsResponse.headers["Cache-Control"]).toBe("no-store");
    expect(logs.error).toHaveBeenCalledTimes(3);
  });

  it("has a VTIMEZONE block for every zone the shared metro map can resolve", () => {
    for (const zone of new Set(Object.values(metroTimeZones))) {
      expect(hasVTimeZoneBlock(zone), `missing VTIMEZONE block for ${zone}`).toBe(true);
    }
    expect(hasVTimeZoneBlock("America/Denver")).toBe(false);
  });
});
