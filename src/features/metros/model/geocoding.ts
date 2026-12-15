/**
 * Provider-agnostic geocoding adapter (session 428).
 *
 * Application code calls `geocode(address, { providers })` and never a vendor
 * SDK. Each provider is a small descriptor that builds a request and reads the
 * vendor's response; `geocode` tries them in order and degrades gracefully:
 *
 *   - a provider that is not configured, times out, returns a non-OK status,
 *     or sends a malformed body is skipped, with the reason reported;
 *   - the first provider that returns usable coordinates wins;
 *   - no coordinates from anyone is a reported `unresolved` result, never a
 *     thrown error, so a submission is not blocked by a geocoder outage.
 *
 * Responses are normalized into SalsaSegura's own shape, which feeds
 * `resolveAddress` (session 458) so the canonical city identity is computed by
 * the same rules as every other workflow.
 */

import { resolveAddress, type ResolvedAddress } from "./addressResolution";

export type GeocodingCoordinates = { latitude: number; longitude: number };

/** One provider's raw answer, already reduced to what the app needs. */
export type GeocodedPlace = {
  label: string;
  street: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  country: string | null;
  coordinates: GeocodingCoordinates | null;
};

/** The vendor boundary. `fetch` is injected so tests never hit the network. */
export type GeocodingProvider = {
  /** Stable id, e.g. "nominatim". */
  id: string;
  /** Human name for diagnostics. */
  name: string;
  /** False when the provider has no key or endpoint in this environment. */
  isConfigured: () => boolean;
  /** Build the outbound request; throwing means "cannot ask this provider". */
  buildRequest: (address: string) => { url: string; init?: Parameters<typeof fetch>[1] };
  /** Read the vendor response; throw on a malformed body. */
  parseResponse: (body: unknown) => GeocodedPlace[];
};

/** The environment values an adapter may read; never secrets in code. */
export type GeocodingEnv = Record<string, string | undefined>;

export type GeocodeProviderAttempt = {
  providerId: string;
  status: "ok" | "skipped" | "failed";
  /** Why, when not ok. */
  reason?: string;
  resultCount?: number;
};

export type GeocodeResult =
  | {
      status: "resolved";
      providerId: string;
      place: GeocodedPlace;
      address: ResolvedAddress;
      attempts: GeocodeProviderAttempt[];
    }
  | { status: "unresolved"; attempts: GeocodeProviderAttempt[] };

export type GeocodeOptions = {
  providers: ReadonlyArray<GeocodingProvider>;
  /** Injected for tests; defaults to the global fetch. */
  fetch?: typeof fetch;
  /** Per-provider timeout in milliseconds. */
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 5000;

/** True when a coordinate pair is finite and in range. */
function isUsableCoordinates(value: GeocodingCoordinates | null): value is GeocodingCoordinates {
  return (
    value !== null &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

/**
 * Resolve one free-text address to structured geography through the first
 * provider that answers with usable coordinates. Never throws for provider
 * trouble; every attempt is reported.
 */
export async function geocode(address: string, options: GeocodeOptions): Promise<GeocodeResult> {
  const doFetch = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const attempts: GeocodeProviderAttempt[] = [];
  const query = address.trim();

  if (!query) {
    return { status: "unresolved", attempts: [{ providerId: "none", status: "skipped", reason: "empty address" }] };
  }

  for (const provider of options.providers) {
    if (!provider.isConfigured()) {
      attempts.push({ providerId: provider.id, status: "skipped", reason: "not configured" });
      continue;
    }

    let request: { url: string; init?: Parameters<typeof fetch>[1] };
    try {
      request = provider.buildRequest(query);
    } catch (error) {
      attempts.push({ providerId: provider.id, status: "skipped", reason: `request not built: ${(error as Error).message}` });
      continue;
    }

    try {
      const response = await doFetch(request.url, {
        ...request.init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        attempts.push({ providerId: provider.id, status: "failed", reason: `HTTP ${response.status}` });
        continue;
      }
      const places = provider.parseResponse(await response.json());
      const place = places.find((candidate) => isUsableCoordinates(candidate.coordinates));
      if (!place) {
        attempts.push({ providerId: provider.id, status: "failed", reason: "no result with coordinates", resultCount: places.length });
        continue;
      }
      attempts.push({ providerId: provider.id, status: "ok", resultCount: places.length });
      return {
        status: "resolved",
        providerId: provider.id,
        place,
        address: resolveAddress(place),
        attempts,
      };
    } catch (error) {
      const reason = (error as Error).name === "TimeoutError" ? "timed out" : (error as Error).message;
      attempts.push({ providerId: provider.id, status: "failed", reason });
    }
  }

  return { status: "unresolved", attempts };
}

// ---------------------------------------------------------------------------
// Provider descriptors. Only request/response shapes live here; nothing in the
// app imports a vendor name.
// ---------------------------------------------------------------------------

type NominatimResult = {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: Record<string, string | undefined>;
};

/**
 * OpenStreetMap Nominatim. Needs no key, so it is the default fallback; it
 * requires a descriptive User-Agent.
 */
export function nominatimProvider(env: GeocodingEnv): GeocodingProvider {
  const endpoint = env.NOMINATIM_URL ?? "https://nominatim.openstreetmap.org/search";
  const contact = env.GEOCODING_CONTACT ?? env.AUTH_EXTERNAL_URL ?? "https://www.salsasegura.com";
  return {
    id: "nominatim",
    name: "OpenStreetMap Nominatim",
    isConfigured: () => Boolean(endpoint),
    buildRequest: (address) => ({
      url: `${endpoint}?q=${encodeURIComponent(address)}&format=jsonv2&addressdetails=1&limit=5`,
      init: { headers: { "User-Agent": `SalsaSegura geocoder (${contact})`, Accept: "application/json" } },
    }),
    parseResponse: (body) => {
      if (!Array.isArray(body)) throw new Error("expected an array of places");
      return (body as NominatimResult[]).map((row) => {
        const parts = row.address ?? {};
        const latitude = Number(row.lat);
        const longitude = Number(row.lon);
        return {
          label: row.display_name ?? "",
          street: [parts.house_number, parts.road].filter(Boolean).join(" ") || null,
          city: parts.city ?? parts.town ?? parts.village ?? parts.hamlet ?? parts.municipality ?? null,
          region: parts.state ?? parts.state_code ?? null,
          postalCode: parts.postcode ?? null,
          country: parts.country_code?.toUpperCase() ?? parts.country ?? null,
          coordinates: Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null,
        };
      });
    },
  };
}

type PhotonFeature = {
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    state?: string;
    countrycode?: string;
    country?: string;
  };
  geometry?: { coordinates?: [number, number] };
};

/** Photon (Komoot): an alternative provider with the same normalized output. */
export function photonProvider(env: GeocodingEnv): GeocodingProvider {
  const endpoint = env.PHOTON_URL ?? "https://photon.komoot.io/api/";
  return {
    id: "photon",
    name: "Photon",
    isConfigured: () => Boolean(endpoint),
    buildRequest: (address) => ({ url: `${endpoint}?q=${encodeURIComponent(address)}&limit=5` }),
    parseResponse: (body) => {
      const features = (body as { features?: PhotonFeature[] } | null)?.features;
      if (!Array.isArray(features)) throw new Error("expected a features array");
      return features.map((feature) => {
        const p = feature.properties ?? {};
        const coordinates = feature.geometry?.coordinates;
        return {
          label: [p.name, p.street, p.city, p.state, p.country].filter(Boolean).join(", "),
          street: [p.housenumber, p.street].filter(Boolean).join(" ") || null,
          city: p.city ?? null,
          region: p.state ?? null,
          postalCode: p.postcode ?? null,
          country: p.countrycode?.toUpperCase() ?? p.country ?? null,
          coordinates:
            coordinates && Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])
              ? { latitude: coordinates[1], longitude: coordinates[0] }
              : null,
        };
      });
    },
  };
}

/**
 * The configured provider list: the primary named by GEOCODING_PROVIDER first,
 * then every other known provider, so one outage degrades to the next.
 * Unknown names are ignored rather than breaking every submission.
 */
export function configuredGeocodingProviders(env: GeocodingEnv): GeocodingProvider[] {
  const known: Record<string, (env: GeocodingEnv) => GeocodingProvider> = {
    nominatim: nominatimProvider,
    photon: photonProvider,
  };
  const primary = (env.GEOCODING_PROVIDER ?? "nominatim").trim().toLowerCase();
  const order = [primary, ...Object.keys(known).filter((id) => id !== primary)];
  return order.flatMap((id) => (known[id] ? [known[id](env)] : []));
}
