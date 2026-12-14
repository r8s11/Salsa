import { afterEach, describe, expect, it, vi } from "vitest";
import { captureFirstTouch, classifyFirstTouch, classifyReferrerHost, firstTouchProperties, getFirstTouch, landingSource, parseFirstTouch, tagShareUrl } from "./attribution";

const NOW = new Date("2026-05-01T12:00:00.000Z");
const SITE = "www.salsasegura.com";

describe("parseFirstTouch", () => {
  it("keeps UTM parameters, the external referrer host and the landing path", () => {
    expect(
      parseFirstTouch(
        new URL("https://www.salsasegura.com/events/boston?utm_source=instagram&utm_medium=organic_social&utm_campaign=boston_rsvp_202605&utm_content=reel1&utm_term=bachata&email=x@y.z"),
        "https://l.instagram.com/some/path?u=secret",
        NOW
      )
    ).toEqual({
      utm_source: "instagram",
      utm_medium: "organic_social",
      utm_campaign: "boston_rsvp_202605",
      utm_content: "reel1",
      utm_term: "bachata",
      referrer_host: "l.instagram.com",
      landing_path: "/events/boston",
      captured_at: "2026-05-01T12:00:00.000Z",
    });
  });

  it("records an external referrer without UTM parameters", () => {
    expect(parseFirstTouch(new URL(`https://${SITE}/`), "https://www.google.com/", NOW)).toEqual({
      referrer_host: "www.google.com",
      landing_path: "/",
      captured_at: NOW.toISOString(),
    });
  });

  it("returns null for direct and internal visits", () => {
    expect(parseFirstTouch(new URL(`https://${SITE}/calendar`), "", NOW)).toBeNull();
    expect(parseFirstTouch(new URL(`https://${SITE}/calendar`), `https://${SITE}/`, NOW)).toBeNull();
    expect(parseFirstTouch(new URL(`https://${SITE}/calendar`), "not a url", NOW)).toBeNull();
  });

  it("trims, drops blank values and caps length", () => {
    const touch = parseFirstTouch(
      new URL(`https://${SITE}/?utm_source=%20tiktok%20&utm_medium=&utm_campaign=${"x".repeat(300)}`),
      "",
      NOW
    );
    expect(touch?.utm_source).toBe("tiktok");
    expect(touch).not.toHaveProperty("utm_medium");
    expect(touch?.utm_campaign).toHaveLength(100);
  });
});

describe("firstTouchProperties", () => {
  it("prefixes fields for PostHog super/person properties", () => {
    expect(
      firstTouchProperties({ utm_source: "instagram", landing_path: "/", captured_at: NOW.toISOString() })
    ).toEqual({
      first_utm_source: "instagram",
      first_landing_path: "/",
      first_captured_at: NOW.toISOString(),
    });
    expect(firstTouchProperties(null)).toEqual({});
  });
});

describe("captureFirstTouch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("captures the landing URL once per page load", () => {
    window.history.replaceState(null, "", "/submit?utm_source=instagram");
    expect(captureFirstTouch()).toMatchObject({ utm_source: "instagram", landing_path: "/submit" });
    expect(getFirstTouch()).toMatchObject({ utm_source: "instagram" });
  });

  it("records nothing when the browser sends Global Privacy Control or Do Not Track", () => {
    window.history.replaceState(null, "", "/submit?utm_source=instagram");
    vi.stubGlobal("navigator", { ...navigator, globalPrivacyControl: true });
    expect(captureFirstTouch()).toBeNull();
    vi.stubGlobal("navigator", { ...navigator, globalPrivacyControl: false, doNotTrack: "1" });
    expect(captureFirstTouch()).toBeNull();
    expect(getFirstTouch()).toBeNull();
  });
});

describe("share tagging convention", () => {
  const LINK = "https://www.salsasegura.com/events/noche-latina?ref=host";

  it("adds medium, source, campaign and content while keeping the path and other parameters", () => {
    const url = new URL(
      tagShareUrl(LINK, { medium: "share", source: "Instagram DM", campaign: "Holiday Social", content: "story" })
    );
    expect(url.origin + url.pathname).toBe("https://www.salsasegura.com/events/noche-latina");
    expect(url.searchParams.get("ref")).toBe("host");
    expect(url.searchParams.get("utm_medium")).toBe("share");
    expect(url.searchParams.get("utm_source")).toBe("instagram_dm");
    expect(url.searchParams.get("utm_campaign")).toBe("holiday_social");
    expect(url.searchParams.get("utm_content")).toBe("story");
  });

  it("replaces an already tagged link instead of stacking UTMs", () => {
    const url = new URL(
      tagShareUrl(`${LINK}&utm_source=old&utm_medium=old`, { medium: "email", source: "newsletter", campaign: "weekly" })
    );
    expect(url.searchParams.getAll("utm_source")).toEqual(["newsletter"]);
    expect(url.searchParams.get("utm_medium")).toBe("email");
    expect(url.searchParams.has("utm_content")).toBe(false);
  });

  it("returns an invalid URL unchanged so a share link never breaks", () => {
    expect(tagShareUrl("not a url", { medium: "share", source: "x", campaign: "y" })).toBe("not a url");
  });

  it("names the landing source, and says direct when there is none", () => {
    expect(landingSource({ utm_source: "instagram", landing_path: "/", captured_at: NOW.toISOString() })).toBe("instagram");
    expect(landingSource({ referrer_host: "www.google.com", landing_path: "/", captured_at: NOW.toISOString() })).toBe("www.google.com");
    expect(landingSource(null)).toBe("direct");
  });
});

describe("classifyReferrerHost (session 347 fixture)", () => {
  it.each([
    ["chatgpt.com", "ai_referral"],
    ["www.chatgpt.com", "ai_referral"],
    ["sub.chatgpt.com", "ai_referral"],
    ["claude.ai", "ai_referral"],
    ["perplexity.ai", "ai_referral"],
    ["gemini.google.com", "ai_referral"],
    ["meta.ai", "ai_referral"],
    ["copilot.microsoft.com", "ai_referral"],
    ["poe.com", "ai_referral"],
    ["you.com", "ai_referral"],
    ["kagi.com", "ai_referral"],
    ["google.com", "other_search"],
    ["duckduckgo.com", "ai_search_hybrid"],
    ["search.brave.com", "ai_search_hybrid"],
    ["chatgpt.com.evil.example", "other"],
    ["fakechatgpt.com", "other"],
    ["notchatgpt.com", "other"],
    ["www.salsasegura.com", "other_internal"],
    ["l.instagram.com", "other_social"],
  ] as const)("classifies %s as %s", (host, expected) => {
    expect(classifyReferrerHost(host)).toBe(expected);
  });

  it("keeps missing referrers direct and unknown, never AI", () => {
    expect(classifyReferrerHost("")).toBe("direct_unknown");
    expect(classifyReferrerHost(null)).toBe("direct_unknown");
    expect(classifyReferrerHost(undefined)).toBe("direct_unknown");
    expect(classifyFirstTouch(null)).toBe("direct_unknown");
    expect(classifyFirstTouch({ landing_path: "/", captured_at: NOW.toISOString() })).toBe("direct_unknown");
  });

  it("normalizes case and whitespace before matching", () => {
    expect(classifyReferrerHost("  WWW.ChatGPT.com ")).toBe("ai_referral");
  });
});
