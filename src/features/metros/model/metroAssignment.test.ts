import { describe, expect, it } from "vitest";
import {
  assignMetro,
  assignmentAuditLabel,
  recordAutomaticAssignment,
  recordOverride,
  recordUnresolvedAssignment,
} from "./metroAssignment";

const catalog = [
  { slug: "new-york-city", name: "New York City", stateRegion: "NY", countryCode: "US" },
  { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US" },
  { slug: "salem-nh", name: "Salem", stateRegion: "NH", countryCode: "US" },
  { slug: "salem-ma", name: "Salem", stateRegion: "MA", countryCode: "US" },
];

describe("assignMetro", () => {
  it("resolves a known city to its existing metro", () => {
    expect(assignMetro({ name: "new york city", region: "New York", country: "United States" }, catalog)).toEqual({
      status: "assigned",
      metro: catalog[0],
      reason: "identity",
      confidence: "exact",
    });
  });

  it("keeps same-named cities in different states distinct", () => {
    const nh = assignMetro({ name: "Salem", region: "New Hampshire", country: "US" }, catalog);
    const ma = assignMetro({ name: "Salem", region: "MA", country: "US" }, catalog);
    expect(nh).toMatchObject({ status: "assigned", metro: { slug: "salem-nh" } });
    expect(ma).toMatchObject({ status: "assigned", metro: { slug: "salem-ma" } });
  });

  it("reports an unresolved city as valid, with its canonical identity, and assigns nothing", () => {
    const result = assignMetro({ name: "  Chula   Vista ", region: "California", country: "USA" }, catalog);
    expect(result).toEqual({
      status: "unresolved",
      identity: { name: "Chula Vista", region: "CA", country: "us" },
    });
  });

  it("never resolves a city without a region to a specific metro", () => {
    expect(assignMetro({ name: "Salem", country: "US" }, catalog).status).toBe("unresolved");
  });

  it("reports duplicate catalog identities as ambiguous instead of picking one", () => {
    const duplicated = [...catalog, { slug: "boston-2", name: "Boston", stateRegion: "MA", countryCode: "US" }];
    expect(assignMetro({ name: "Boston", region: "Massachusetts", country: "US" }, duplicated)).toMatchObject({
      status: "ambiguous",
      candidates: [{ slug: "boston" }, { slug: "boston-2" }],
    });
  });
});

describe("assignment records", () => {
  it("distinguishes automatic, overridden and unresolved assignments", () => {
    const automatic = recordAutomaticAssignment("boston", "2026-12-15T00:00:00Z");
    const unresolved = recordUnresolvedAssignment("2026-12-15T00:00:00Z");
    const corrected = recordOverride(unresolved, "boston", "admin-1", "2026-12-15T01:00:00Z", "Postal code is Boston");
    expect(automatic.source).toBe("automatic");
    expect(unresolved.source).toBe("unresolved");
    expect(corrected.source).toBe("override");
    expect(corrected.metroSlug).toBe("boston");
    expect(corrected.overriddenBy).toBe("admin-1");
  });

  it("keeps the earlier history on override", () => {
    const record = recordOverride(
      recordUnresolvedAssignment("2026-12-15T00:00:00Z"),
      "boston",
      "admin-1",
      "2026-12-15T01:00:00Z",
      "Postal code is Boston"
    );
    expect(record.history).toEqual([
      { source: "unresolved", metroSlug: null, at: "2026-12-15T00:00:00Z", by: null },
      { source: "override", metroSlug: "boston", at: "2026-12-15T01:00:00Z", by: "admin-1" },
    ]);
  });

  it("lets an override clear a wrong metro back to unresolved without deleting location", () => {
    const record = recordOverride(
      recordAutomaticAssignment("boston", "2026-12-15T00:00:00Z"),
      null,
      "admin-1",
      "2026-12-15T01:00:00Z",
      "Actually Worcester"
    );
    expect(record.source).toBe("unresolved");
    expect(record.metroSlug).toBeNull();
    expect(record.overriddenBy).toBe("admin-1");
    expect(assignmentAuditLabel(record)).toContain("Marked unresolved by admin-1");
  });

  it("labels each source for audit", () => {
    expect(assignmentAuditLabel(recordAutomaticAssignment("boston", "2026-12-15T00:00:00Z"))).toBe("Automatic: boston");
    expect(assignmentAuditLabel(recordUnresolvedAssignment("2026-12-15T00:00:00Z"))).toBe("Unresolved: awaiting review");
    expect(
      assignmentAuditLabel(
        recordOverride(recordAutomaticAssignment("boston", "2026-12-15T00:00:00Z"), "new-york-city", "admin-1", "2026-12-15T01:00:00Z", "Wrong metro")
      )
    ).toBe("Manual override by admin-1 on 2026-12-15T01:00:00Z: new-york-city (Wrong metro)");
  });
});
