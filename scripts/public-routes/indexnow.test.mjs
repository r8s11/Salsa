import { describe, expect, it, vi } from "vitest";
import {
  INDEXNOW_ENDPOINT,
  TEST_ENDPOINT,
  buildPayload,
  changedUrls,
  isValidKey,
  publicUrls,
  submit,
} from "./indexnow.mjs";

const KEY = "0123456789abcdef0123456789abcdef";
const ORIGIN = "https://www.salsasegura.com";

const ok = (status = 200) => vi.fn(async () => ({ status }));

describe("isValidKey", () => {
  it("accepts a hex key and rejects short, empty or non-alphanumeric ones", () => {
    expect(isValidKey(KEY)).toBe(true);
    expect(isValidKey("abc")).toBe(false);
    expect(isValidKey("")).toBe(false);
    expect(isValidKey("not a key!")).toBe(false);
    expect(isValidKey(undefined)).toBe(false);
  });
});

describe("publicUrls", () => {
  it("keeps only canonical indexable public paths, deduplicated", () => {
    const urls = publicUrls([
      { path: "/events/havana-nights" },
      { path: "/events/havana-nights" },
      { path: "/calendar?date=today" },
      { path: "/draft-event", robots: "noindex, nofollow" },
      { path: "//evil.example/x" },
      { path: "https://evil.example/x" },
    ]);
    expect(urls).toEqual([`${ORIGIN}/events/havana-nights`]);
  });

  it("excludes private or unapproved routes because the table never lists them", () => {
    // A route table built only from public_events and the public directory
    // contains nothing else; the adapter trusts isIndexable, not the caller.
    expect(publicUrls([{ path: "/admin", robots: "noindex" }])).toEqual([]);
  });
});

describe("changedUrls", () => {
  it("reports created, updated and deleted paths", () => {
    const previous = ["/a", "/b", "/gone"];
    const current = ["/a", "/b", "/new"];
    expect(changedUrls(previous, current, ["/a"])).toEqual(["/a", "/gone", "/new"]);
  });

  it("does not report a path that was never public", () => {
    expect(changedUrls(["/a"], ["/a"], ["/private"])).toEqual([]);
  });
});

describe("buildPayload", () => {
  it("builds a valid IndexNow request", () => {
    expect(buildPayload([`${ORIGIN}/events/x`], KEY)).toEqual({
      host: "www.salsasegura.com",
      key: KEY,
      keyLocation: `${ORIGIN}/${KEY}.txt`,
      urlList: [`${ORIGIN}/events/x`],
    });
  });

  it("refuses a URL on another host", () => {
    expect(() => buildPayload(["https://evil.example/x"], KEY)).toThrow(/Not a www\.salsasegura\.com URL/);
  });

  it("returns null for an empty list", () => {
    expect(buildPayload([], KEY)).toBeNull();
  });
});

describe("submit", () => {
  const url = `${ORIGIN}/events/x`;

  it("sends a valid request and reports the status", async () => {
    const fetchImpl = ok(200);
    const result = await submit({ urls: [url], key: KEY, fetchImpl });
    expect(result).toMatchObject({ sent: [url], skipped: null, status: 200 });
    const [endpoint, init] = fetchImpl.mock.calls[0];
    expect(endpoint).toBe(INDEXNOW_ENDPOINT);
    expect(JSON.parse(init.body)).toMatchObject({ host: "www.salsasegura.com", key: KEY, urlList: [url] });
  });

  it("does not send anything without a valid key", async () => {
    const fetchImpl = ok();
    expect(await submit({ urls: [url], key: "", fetchImpl })).toMatchObject({ skipped: "invalid-key" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("builds the request but sends nothing on a dry run", async () => {
    const fetchImpl = ok();
    const result = await submit({ urls: [url], key: KEY, endpoint: TEST_ENDPOINT, dryRun: true, fetchImpl });
    expect(result).toMatchObject({ sent: [url], skipped: "dry-run" });
    expect(result.request).toMatchObject({ endpoint: TEST_ENDPOINT });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("retries 429 and 5xx with backoff, then succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({ status: 429 })
      .mockResolvedValueOnce({ status: 503 })
      .mockResolvedValueOnce({ status: 200 });
    const sleep = vi.fn(async () => {});
    const result = await submit({ urls: [url], key: KEY, fetchImpl, sleep });
    expect(result.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1000, 2000]);
  });

  it("does not retry a 403 (bad key)", async () => {
    const fetchImpl = ok(403);
    const result = await submit({ urls: [url], key: KEY, fetchImpl, sleep: async () => {} });
    expect(result).toMatchObject({ skipped: "http-403" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("gives up after the retry budget on a persistent network error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    const result = await submit({ urls: [url], key: KEY, fetchImpl, sleep: async () => {}, retries: 2 });
    expect(result).toMatchObject({ sent: [], status: null });
    expect(result.skipped).toContain("ECONNREFUSED");
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("suppresses duplicates in one request", async () => {
    const fetchImpl = ok(202);
    const result = await submit({ urls: [url, url], key: KEY, fetchImpl });
    expect(result.sent).toEqual([url]);
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).urlList).toEqual([url]);
  });
});
