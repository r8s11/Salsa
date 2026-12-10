import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  trackInstructor,
  trackInstructorBatch,
  classifySource,
  rememberPathname,
  __resetClientIdForTesting,
} from "./trackInstructor";

type RpcArgs = Record<string, unknown>;
const calls: [string, RpcArgs | undefined][] = [];
let shouldReject = false;

vi.mock("../../../lib/supabase", () => ({
  supabase: {
    rpc: (fn: string, args?: RpcArgs) => {
      calls.push([fn, args]);
      if (shouldReject) return Promise.resolve({ data: null, error: new Error("down") });
      return Promise.resolve({ data: null, error: null });
    },
  },
}));

vi.mock("../../../shared/analytics/privacySignal", () => ({
  hasPrivacySignal: vi.fn(() => false),
}));

import { hasPrivacySignal } from "../../../shared/analytics/privacySignal";

function setLocation(hostname: string, pathname: string): void {
  Object.defineProperty(window, "location", {
    configurable: true,
    writable: true,
    value: { hostname, pathname },
  });
}

beforeEach(() => {
  calls.length = 0;
  shouldReject = false;
  __resetClientIdForTesting();
  vi.mocked(hasPrivacySignal).mockReturnValue(false);
  localStorage.clear();
  setLocation("salsasegura.example", "/");
  vi.spyOn(crypto, "randomUUID").mockReturnValue("00000000-0000-0000-0000-000000000001");
});

function argOf(call: [string, RpcArgs | undefined]): RpcArgs {
  return call[1] ?? {};
}

describe("classifySource", () => {
  it("returns direct_or_unknown with no referrer and no prior path", () => {
    expect(classifySource("")).toBe("direct_or_unknown");
  });

  it("returns directory for the instructors listing path", () => {
    rememberPathname("/instructors");
    expect(classifySource("")).toBe("directory");
    rememberPathname("/instructors/mia-rivera");
    expect(classifySource("")).toBe("directory");
  });

  it("returns school_page for /s/ paths", () => {
    rememberPathname("/s/salsa-studio");
    expect(classifySource("")).toBe("school_page");
  });

  it("classifies same-site referrer by pathname", () => {
    expect(classifySource("https://salsasegura.example/instructors/mia-rivera")).toBe("directory");
    expect(classifySource("https://salsasegura.example/s/salsa-studio")).toBe("school_page");
    expect(classifySource("https://salsasegura.example/about")).toBe("other_site");
  });

  it("classifies external search engine hosts", () => {
    expect(classifySource("https://www.google.com/search?q=x")).toBe("search_engine");
    expect(classifySource("https://bing.com/")).toBe("search_engine");
  });

  it("classifies external social hosts", () => {
    expect(classifySource("https://www.instagram.com/")).toBe("social");
    expect(classifySource("https://x.com/")).toBe("social");
  });

  it("returns other_site for unknown external hosts", () => {
    expect(classifySource("https://example.com/")).toBe("other_site");
  });

  it("returns other_site for malformed referrers", () => {
    expect(classifySource("not a url")).toBe("other_site");
  });
});

describe("trackInstructor", () => {
  it("calls instructor_track with slug, metric, source and client id", () => {
    trackInstructor("mia-rivera", "view", "directory");
    expect(calls).toEqual([
      ["instructor_track", {
        p_slug: "mia-rivera",
        p_metric: "view",
        p_source: "directory",
        p_client_id: "00000000-0000-0000-0000-000000000001",
      }],
    ]);
  });

  it("uses source na for appearance and book_click", () => {
    trackInstructor("mia-rivera", "appearance", "na");
    trackInstructor("mia-rivera", "book_click", "na");
    expect(calls.map(([, a]) => (a ?? {}).p_source)).toEqual(["na", "na"]);
  });

  it("sends nothing when privacy signal is set", () => {
    vi.mocked(hasPrivacySignal).mockReturnValue(true);
    trackInstructor("mia-rivera", "view", "directory");
    expect(calls).toEqual([]);
  });

  it("swallows supabase failures", () => {
    shouldReject = true;
    expect(() => trackInstructor("mia-rivera", "view", "directory")).not.toThrow();
    expect(calls).toHaveLength(1);
  });

  it("keeps a stable client id across calls", () => {
    trackInstructor("mia-rivera", "view", "directory");
    trackInstructor("mia-rivera", "appearance", "na");
    const ids = calls.map(([, a]) => String((a ?? {}).p_client_id));
    expect(ids[0]).toBe(ids[1]);
    expect(ids[0]).toMatch(/^[0-9a-f]{8}-/);
  });

  it("persists a valid stored client id", () => {
    localStorage.setItem("salsa.instructor-visitor", "11111111-1111-1111-1111-111111111111");
    trackInstructor("mia-rivera", "view", "directory");
    expect(argOf(calls[0]).p_client_id).toBe("11111111-1111-1111-1111-111111111111");
  });

  it("ignores an invalid stored client id", () => {
    localStorage.setItem("salsa.instructor-visitor", "not-a-uuid");
    trackInstructor("mia-rivera", "view", "directory");
    expect(argOf(calls[0]).p_client_id).not.toBe("not-a-uuid");
  });
});

describe("trackInstructorBatch", () => {
  it("calls instructor_track_batch with slugs, source na and client id", () => {
    trackInstructorBatch(["mia-rivera", "leo-rivera"]);
    expect(calls).toEqual([
      ["instructor_track_batch", {
        p_slugs: ["mia-rivera", "leo-rivera"],
        p_source: "na",
        p_client_id: "00000000-0000-0000-0000-000000000001",
      }],
    ]);
  });

  it("sends nothing when privacy signal is set", () => {
    vi.mocked(hasPrivacySignal).mockReturnValue(true);
    trackInstructorBatch(["mia-rivera"]);
    expect(calls).toEqual([]);
  });

  it("swallows supabase failures", () => {
    shouldReject = true;
    expect(() => trackInstructorBatch(["mia-rivera"])).not.toThrow();
    expect(calls).toHaveLength(1);
  });
});
