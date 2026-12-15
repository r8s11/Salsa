import { describe, expect, it, vi } from "vitest";
import {
  configuredGeocodingProviders,
  geocode,
  nominatimProvider,
  photonProvider,
  type GeocodingProvider,
} from "./geocoding";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

const nominatimBody = [
  {
    display_name: "123 Broadway, New York, NY 10012, United States",
    lat: "40.7252",
    lon: "-73.9961",
    address: { house_number: "123", road: "Broadway", city: "New York", state: "New York", postcode: "10012", country_code: "us" },
  },
];

const photonBody = {
  features: [
    {
      properties: { name: "123", street: "Broadway", housenumber: "123", city: "New York", state: "New York", postcode: "10012", countrycode: "US" },
      geometry: { coordinates: [-73.9961, 40.7252] },
    },
  ],
};

const stub = (id: string, overrides: Partial<GeocodingProvider> = {}): GeocodingProvider => ({
  id,
  name: id,
  isConfigured: () => true,
  buildRequest: () => ({ url: `https://${id}.example/search` }),
  parseResponse: () => [],
  ...overrides,
});

describe("geocode", () => {
  it("returns normalized geography from the first provider that answers", async () => {
    const fetch = vi.fn(async () => json(nominatimBody));
    const result = await geocode("123 Broadway, New York", { providers: [nominatimProvider({})], fetch });
    expect(result.status).toBe("resolved");
    if (result.status !== "resolved") return;
    expect(result.providerId).toBe("nominatim");
    expect(result.place).toMatchObject({ city: "New York", region: "New York", postalCode: "10012", country: "US" });
    expect(result.place.coordinates).toEqual({ latitude: 40.7252, longitude: -73.9961 });
    expect(result.address.identity).toEqual({ name: "New York", region: "NY", country: "us" });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("falls back to the next provider when the primary returns an error", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValueOnce(json(photonBody));
    const result = await geocode("123 Broadway", {
      providers: [nominatimProvider({}), photonProvider({})],
      fetch,
    });
    expect(result.status).toBe("resolved");
    if (result.status !== "resolved") return;
    expect(result.providerId).toBe("photon");
    expect(result.attempts.map((a) => [a.providerId, a.status])).toEqual([
      ["nominatim", "failed"],
      ["photon", "ok"],
    ]);
  });

  it("falls back when the primary times out", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
    const fetch = vi.fn().mockRejectedValueOnce(timeout).mockResolvedValueOnce(json(photonBody));
    const result = await geocode("x", { providers: [nominatimProvider({}), photonProvider({})], fetch });
    expect(result.status).toBe("resolved");
    if (result.status !== "resolved") return;
    expect(result.attempts[0]).toMatchObject({ providerId: "nominatim", status: "failed", reason: "timed out" });
  });

  it("skips a provider that is not configured", async () => {
    const fetch = vi.fn(async () => json(photonBody));
    const result = await geocode("x", {
      providers: [stub("off", { isConfigured: () => false }), photonProvider({})],
      fetch,
    });
    expect(result.attempts[0]).toEqual({ providerId: "off", status: "skipped", reason: "not configured" });
    expect(result.status).toBe("resolved");
  });

  it("skips a provider whose request cannot be built", async () => {
    const fetch = vi.fn(async () => json(photonBody));
    const result = await geocode("x", {
      providers: [stub("broken", { buildRequest: () => { throw new Error("no key"); } }), photonProvider({})],
      fetch,
    });
    expect(result.attempts[0]).toMatchObject({ providerId: "broken", status: "skipped" });
    expect(result.status).toBe("resolved");
  });

  it("treats a malformed body as a provider failure, not a crash", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ nope: true })).mockResolvedValueOnce(json(photonBody));
    const result = await geocode("x", { providers: [nominatimProvider({}), photonProvider({})], fetch });
    expect(result.attempts[0]).toMatchObject({ providerId: "nominatim", status: "failed" });
    expect(result.status).toBe("resolved");
  });

  it("reports unresolved when every provider is down, without throwing", async () => {
    const fetch = vi.fn(async () => json({}, 500));
    const result = await geocode("123 Main St", { providers: [nominatimProvider({}), photonProvider({})], fetch });
    expect(result.status).toBe("unresolved");
    expect(result.attempts.every((a) => a.status === "failed")).toBe(true);
  });

  it("ignores results without usable coordinates", async () => {
    const fetch = vi.fn(async () => json([{ lat: "abc", lon: "999" }]));
    const result = await geocode("x", { providers: [nominatimProvider({})], fetch });
    expect(result.status).toBe("unresolved");
  });

  it("does not call any provider for an empty address", async () => {
    const fetch = vi.fn();
    const result = await geocode("   ", { providers: [nominatimProvider({})], fetch });
    expect(result.status).toBe("unresolved");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("configuredGeocodingProviders", () => {
  it("puts the configured primary first and keeps the others as fallbacks", () => {
    expect(configuredGeocodingProviders({ GEOCODING_PROVIDER: "photon" }).map((p) => p.id)).toEqual(["photon", "nominatim"]);
    expect(configuredGeocodingProviders({}).map((p) => p.id)).toEqual(["nominatim", "photon"]);
  });

  it("ignores an unknown provider name instead of failing", () => {
    expect(configuredGeocodingProviders({ GEOCODING_PROVIDER: "whatever" }).map((p) => p.id)).toEqual(["nominatim", "photon"]);
  });
});
