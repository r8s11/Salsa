import { describe, expect, it, vi } from "vitest";
import { GeocodingCache } from "./geocodingCache";
import { nominatimProvider, photonProvider } from "./geocoding";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

const nominatimBody = [
  {
    display_name: "123 Broadway, New York, NY",
    lat: "40.7252",
    lon: "-73.9961",
    address: { road: "Broadway", city: "New York", state: "New York", postcode: "10012", country_code: "us" },
  },
];

const providers = [nominatimProvider({}), photonProvider({})];

function clock(start = 1_000_000) {
  let value = start;
  return { now: () => value, advance: (ms: number) => { value += ms; } };
}

describe("GeocodingCache", () => {
  it("makes one provider request for a repeated address", async () => {
    const c = clock();
    const cache = new GeocodingCache({ now: c.now });
    const fetch = vi.fn(async () => json(nominatimBody));

    const first = await cache.resolve("123 Broadway, New York", { providers, fetch });
    const second = await cache.resolve("  123  broadway, new york ", { providers, fetch });

    expect(first).toMatchObject({ status: "resolved", source: "provider" });
    expect(second).toMatchObject({ status: "resolved", source: "cache" });
    expect(fetch).toHaveBeenCalledOnce();
    expect(cache.usageFor("nominatim")).toMatchObject({ requests: 1, hits: 1 });
  });

  it("does not request a known address during a form refresh (concurrent call)", async () => {
    const cache = new GeocodingCache();
    let resolveFetch: (value: Response) => void = () => {};
    const fetch = vi.fn(() => new Promise<Response>((resolve) => { resolveFetch = resolve; }));

    const first = cache.resolve("1 Main St, Boston, MA", { providers, fetch });
    const second = cache.resolve("1 Main St, Boston, MA", { providers, fetch });
    resolveFetch(json(nominatimBody));
    const [a, b] = await Promise.all([first, second]);
    expect(fetch).toHaveBeenCalledOnce();
    expect(a.status).toBe("resolved");
    expect(b.status).toBe("resolved");
  });

  it("refreshes an expired entry", async () => {
    const c = clock();
    const cache = new GeocodingCache({ now: c.now, ttlMs: 1000 });
    const fetch = vi.fn(async () => json(nominatimBody));
    await cache.resolve("addr", { providers, fetch });
    c.advance(1500);
    expect(cache.cached("addr")).toBeNull();
    await cache.resolve("addr", { providers, fetch });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("invalidates one address on demand", async () => {
    const cache = new GeocodingCache();
    const fetch = vi.fn(async () => json(nominatimBody));
    await cache.resolve("addr", { providers, fetch });
    cache.invalidate("addr");
    await cache.resolve("addr", { providers, fetch });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("limits bursts to the configured window and reports how long to wait", async () => {
    const c = clock();
    const cache = new GeocodingCache({ now: c.now, rateLimit: { max: 2, windowMs: 60_000 } });
    const fetch = vi.fn(async () => json(nominatimBody));
    await cache.resolve("a", { providers, fetch });
    await cache.resolve("b", { providers, fetch });
    const limited = await cache.resolve("c", { providers, fetch });
    expect(limited.status).toBe("limited");
    if (limited.status !== "limited") return;
    expect(limited.retryAfterMs).toBe(60_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    c.advance(60_000);
    expect((await cache.resolve("c", { providers, fetch })).status).not.toBe("limited");
  });

  it("records provider errors with their reason", async () => {
    const cache = new GeocodingCache();
    const fetch = vi.fn(async () => json({}, 500));
    await cache.resolve("addr", { providers, fetch });
    expect(cache.usageFor("nominatim")).toMatchObject({ requests: 1, errors: 1 });
    expect(cache.usageFor("nominatim").lastError).toContain("HTTP 500");
    // The second provider also failed, and both are recorded separately.
    expect(cache.usageFor("photon").errors).toBe(1);
  });

  it("caches an unresolved result so a failing address is not retried at once", async () => {
    const cache = new GeocodingCache();
    const fetch = vi.fn(async () => json({}, 500));
    const first = await cache.resolve("addr", { providers, fetch });
    const second = await cache.resolve("addr", { providers, fetch });
    expect(first.status).toBe("unresolved");
    expect(second).toMatchObject({ status: "unresolved", source: "cache" });
    expect(fetch).toHaveBeenCalledTimes(2); // one per provider, once
  });

  it("evicts the oldest entry past the size limit", async () => {
    const cache = new GeocodingCache({ maxEntries: 1 });
    const fetch = vi.fn(async () => json(nominatimBody));
    await cache.resolve("first", { providers, fetch });
    await cache.resolve("second", { providers, fetch });
    expect(cache.cached("first")).toBeNull();
    expect(cache.cached("second")).not.toBeNull();
  });
});
