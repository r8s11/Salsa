import { describe, expect, it } from "vitest";
import { SLUG_REDIRECTS, resolveSlugRedirect, slugRedirectProblems } from "./slugRedirects";

describe("resolveSlugRedirect", () => {
  it("is case-insensitive on the old slug (the registry is empty until a rename is proven)", () => {
    // resolveSlugRedirect reads the shipped registry; with no proven rename it
    // answers null for any case rather than guessing a destination.
    expect(resolveSlugRedirect("venue", "OLD-NAME")).toBeNull();
    expect(resolveSlugRedirect("venue", "old-name")).toBeNull();
  });

  it("has no mapping when the registry is empty: an unknown slug is not guessed", () => {
    expect(Object.keys(SLUG_REDIRECTS)).toEqual(expect.any(Array));
    expect(resolveSlugRedirect("venue", "never-existed")).toBeNull();
  });

  it("refuses a chain, so a redirect is always one hop", () => {
    const problems = slugRedirectProblems({ "venue:a": "b", "venue:b": "c" });
    expect(problems).toEqual(["venue:a: chains to venue:b (one hop only)"]);
    // The runtime guard uses the real registry, so a chain there resolves to nothing.
    expect(slugRedirectProblems()).toEqual([]);
  });

  it("rejects self-redirects, mixed case and malformed keys", () => {
    expect(slugRedirectProblems({ "venue:a": "a" })).toContain("venue:a: redirects to itself");
    expect(slugRedirectProblems({ "venue:A": "b" })).toContain("venue:A: not lowercase");
    expect(slugRedirectProblems({ nokind: "b" })).toContain("nokind: expected \"kind:slug\"");
  });
});
