/**
 * Geocoding cache and provider usage controls (session 432).
 *
 * Wraps the provider-agnostic `geocode` (session 428) so external requests are
 * made only when they can still help:
 *
 *   - Results are cached by the normalized query string, with an expiry and a
 *     refresh path, so a form re-render or a resubmitted address is a hit.
 *   - A rate limit per provider window stops bursts; a call in the same window
 *     is answered from the cache or reported as limited, never sent.
 *   - Concurrent requests for one address share one in-flight request.
 *   - Provider errors are recorded with their reason, and usage is counted, so
 *     limits and unexpected cost are visible rather than silent.
 *
 * In memory by design: one process owns it. The store is injectable if a later
 * session moves it to the database.
 */

import { geocode, type GeocodeOptions, type GeocodeResult } from "./geocoding";
import { foldText } from "./cityIdentity";

export type CacheEntry = {
  result: GeocodeResult;
  /** Epoch milliseconds after which the entry is stale. */
  expiresAt: number;
  createdAt: number;
};

export type ProviderUsage = {
  requests: number;
  hits: number;
  errors: number;
  lastError: string | null;
  /** Epoch milliseconds of the most recent request. */
  lastRequestAt: number | null;
};

export type GeocodingCacheOptions = {
  /** How long a result stays fresh. Default one day. */
  ttlMs?: number;
  /** Maximum cached addresses; the oldest entry is evicted first. */
  maxEntries?: number;
  /** Requests allowed per provider per window. Default 10 per minute. */
  rateLimit?: { max: number; windowMs: number };
  /** Injected clock, for tests. */
  now?: () => number;
};

export type CachedGeocodeOutcome =
  | { status: "resolved"; source: "cache" | "provider"; result: Extract<GeocodeResult, { status: "resolved" }> }
  | { status: "unresolved"; source: "cache" | "provider"; result: Extract<GeocodeResult, { status: "unresolved" }> }
  | { status: "limited"; retryAfterMs: number; cached: GeocodeResult | null };

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 500;
const DEFAULT_RATE_LIMIT = { max: 10, windowMs: 60_000 };

export class GeocodingCache {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly usage = new Map<string, ProviderUsage>();
  private readonly requestTimes = new Map<string, number[]>();
  private readonly inFlight = new Map<string, Promise<GeocodeResult>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly rateLimit: { max: number; windowMs: number };
  private readonly now: () => number;

  constructor(options: GeocodingCacheOptions = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.rateLimit = options.rateLimit ?? DEFAULT_RATE_LIMIT;
    this.now = options.now ?? Date.now;
  }

  private key(address: string): string {
    // Equivalent spellings and surrounding whitespace share one entry.
    return foldText(address);
  }

  /** A fresh cached result for this address, or null (expired counts as null). */
  cached(address: string): GeocodeResult | null {
    const entry = this.entries.get(this.key(address));
    if (!entry) return null;
    if (entry.expiresAt <= this.now()) return null;
    return entry.result;
  }

  /** Drop one address (e.g. after a provider correction) so the next call refreshes. */
  invalidate(address: string): void {
    this.entries.delete(this.key(address));
  }

  usageFor(providerId: string): ProviderUsage {
    return (
      this.usage.get(providerId) ?? {
        requests: 0,
        hits: 0,
        errors: 0,
        lastError: null,
        lastRequestAt: null,
      }
    );
  }

  /** Every provider's usage, for an admin or diagnostic view. */
  allUsage(): Record<string, ProviderUsage> {
    return Object.fromEntries(this.usage);
  }

  private record(providerId: string, change: { request?: boolean; hit?: boolean; error?: string }): void {
    const current = this.usageFor(providerId);
    this.usage.set(providerId, {
      requests: current.requests + (change.request ? 1 : 0),
      hits: current.hits + (change.hit ? 1 : 0),
      errors: current.errors + (change.error ? 1 : 0),
      lastError: change.error ?? current.lastError,
      lastRequestAt: change.request ? this.now() : current.lastRequestAt,
    });
  }

  /** Milliseconds until this provider may be called again, or 0. */
  private retryAfterMs(providerId: string): number {
    const times = (this.requestTimes.get(providerId) ?? []).filter((t) => t > this.now() - this.rateLimit.windowMs);
    this.requestTimes.set(providerId, times);
    if (times.length < this.rateLimit.max) return 0;
    return times[0] + this.rateLimit.windowMs - this.now();
  }

  private store(address: string, result: GeocodeResult): void {
    const key = this.key(address);
    this.entries.delete(key);
    if (this.entries.size >= this.maxEntries) {
      const oldest = [...this.entries.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0];
      if (oldest) this.entries.delete(oldest[0]);
    }
    this.entries.set(key, { result, createdAt: this.now(), expiresAt: this.now() + this.ttlMs });
  }

  /**
   * Cached-or-provider geocode with usage control. Never throws for provider
   * trouble: a limited call reports how long to wait and any stale cached
   * result it can still show.
   */
  async resolve(address: string, options: GeocodeOptions, providerId?: string): Promise<CachedGeocodeOutcome> {
    const cached = this.cached(address);
    if (cached) {
      const provider = providerId ?? options.providers[0]?.id ?? "unknown";
      this.record(provider, { hit: true });
      return cached.status === "resolved"
        ? { status: "resolved", source: "cache", result: cached }
        : { status: "unresolved", source: "cache", result: cached };
    }

    const provider = providerId ?? options.providers[0]?.id ?? "unknown";
    const wait = this.retryAfterMs(provider);
    if (wait > 0) {
      const stale = this.entries.get(this.key(address))?.result ?? null;
      return { status: "limited", retryAfterMs: wait, cached: stale };
    }

    const key = this.key(address);
    const existing = this.inFlight.get(key);
    if (existing) {
      // A form refresh or double submit shares the one request already running.
      const result = await existing;
      return result.status === "resolved"
        ? { status: "resolved", source: "provider", result }
        : { status: "unresolved", source: "provider", result };
    }

    const request = (async () => {
      this.requestTimes.set(provider, [...(this.requestTimes.get(provider) ?? []), this.now()]);
      this.record(provider, { request: true });
      const result = await geocode(address, options);
      for (const failure of result.attempts) {
        if (failure.status === "failed") this.record(failure.providerId, { error: failure.reason ?? "failed" });
      }
      this.store(address, result);
      return result;
    })();
    this.inFlight.set(key, request);
    try {
      const result = await request;
      return result.status === "resolved"
        ? { status: "resolved", source: "provider", result }
        : { status: "unresolved", source: "provider", result };
    } finally {
      this.inFlight.delete(key);
    }
  }
}
