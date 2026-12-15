import { describe, expect, it } from "vitest";
import {
  correctRecovery,
  openRecovery,
  recoveryQueue,
  retryReason,
  reviewRecovery,
  unresolvedFieldsFor,
} from "./locationRecovery";

const at = "2026-12-15T00:00:00Z";
const base = {
  id: "r1",
  entity: { kind: "school", id: "s1" },
  submittedAddress: "  Foo Hall, Somewhere  ",
  providerAttempts: [{ providerId: "nominatim", status: "failed" as const, reason: "timed out" }],
};

describe("openRecovery", () => {
  it("keeps the original address verbatim and assigns no metro", () => {
    const record = openRecovery(base, at);
    expect(record.submittedAddress).toBe("  Foo Hall, Somewhere  ");
    expect(record.metroSlug).toBeNull();
    expect(record.status).toBe("open");
    expect(record.parts).toEqual({ city: null, region: null, country: null });
  });

  it("names every unresolved field", () => {
    expect(openRecovery(base, at).unresolvedFields).toEqual(["city", "region", "country", "metro"]);
    expect(unresolvedFieldsFor({ city: "Boston", region: "MA", country: "US" }, null)).toEqual(["metro"]);
    expect(unresolvedFieldsFor({ city: "Boston", region: "MA", country: "US" }, "boston")).toEqual([]);
  });
});

describe("correctRecovery", () => {
  it("updates only the supplied fields and keeps the original address", () => {
    const corrected = correctRecovery(openRecovery(base, at), { city: "Boston", by: "member-1" }, at);
    expect(corrected.parts).toEqual({ city: "Boston", region: null, country: null });
    expect(corrected.submittedAddress).toBe(base.submittedAddress);
    expect(corrected.unresolvedFields).toContain("region");
  });

  it("does not invent a metro from a corrected city", () => {
    const corrected = correctRecovery(openRecovery(base, at), { city: "Boston", region: "MA", country: "US", by: "member-1" }, at);
    expect(corrected.metroSlug).toBeNull();
    expect(corrected.unresolvedFields).toEqual(["metro"]);
  });

  it("records the attempt", () => {
    const corrected = correctRecovery(openRecovery(base, at), { city: "Boston", by: "member-1" }, at);
    expect(corrected.attempts[corrected.attempts.length - 1]).toMatchObject({ by: "member-1", outcome: "corrected" });
  });

  it("refuses to correct a closed item", () => {
    const resolved = reviewRecovery(openRecovery(base, at), { action: "resolve", metroSlug: "boston", reason: "Verified", by: "admin" }, at);
    expect(() => correctRecovery(resolved, { city: "X", by: "m" }, at)).toThrow(/open location/);
  });
});

describe("reviewRecovery", () => {
  it("resolves with a real metro and a reason", () => {
    const resolved = reviewRecovery(openRecovery(base, at), { action: "resolve", metroSlug: "boston", reason: "Address confirmed", by: "admin" }, at);
    expect(resolved.status).toBe("resolved");
    expect(resolved.metroSlug).toBe("boston");
    expect(resolved.unresolvedFields).toEqual([]);
    expect(resolved.attempts[resolved.attempts.length - 1]).toMatchObject({ by: "admin", outcome: "resolved", note: "Address confirmed" });
  });

  it("declines without assigning a metro", () => {
    const declined = reviewRecovery(openRecovery(base, at), { action: "decline", reason: "Not a real place", by: "admin" }, at);
    expect(declined.status).toBe("declined");
    expect(declined.metroSlug).toBeNull();
  });

  it("requires a reason, and a metro when resolving", () => {
    const record = openRecovery(base, at);
    expect(() => reviewRecovery(record, { action: "decline", reason: " ", by: "admin" }, at)).toThrow(/reason/);
    expect(() => reviewRecovery(record, { action: "resolve", metroSlug: " ", reason: "x", by: "admin" }, at)).toThrow(/metro/);
  });
});

describe("retryReason", () => {
  it("is too soon inside the interval", () => {
    expect(retryReason(openRecovery(base, at), { now: "2026-12-15T01:00:00Z" })).toBe("too-soon");
  });

  it("retries after the interval only when a provider is available again", () => {
    const later = "2026-12-16T01:00:00Z";
    expect(retryReason(openRecovery(base, at), { now: later })).toBe("nothing-new");
    expect(retryReason(openRecovery(base, at), { now: later, providerAvailable: true })).toBe("provider-recovered");
  });

  it("does not retry a closed item", () => {
    const resolved = reviewRecovery(openRecovery(base, at), { action: "resolve", metroSlug: "boston", reason: "ok", by: "admin" }, at);
    expect(retryReason(resolved, { now: "2027-01-01T00:00:00Z", providerAvailable: true })).toBe("closed");
  });
});

describe("recoveryQueue", () => {
  it("lists open items oldest first and hides closed ones", () => {
    const older = openRecovery({ ...base, id: "a" }, "2026-12-01T00:00:00Z");
    const newer = openRecovery({ ...base, id: "b" }, "2026-12-02T00:00:00Z");
    const closed = reviewRecovery(openRecovery({ ...base, id: "c" }, "2026-12-03T00:00:00Z"), { action: "decline", reason: "no", by: "admin" }, "2026-12-04T00:00:00Z");
    expect(recoveryQueue([newer, closed, older]).map((record) => record.id)).toEqual(["a", "b"]);
  });
});
