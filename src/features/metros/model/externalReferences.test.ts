import { describe, expect, it } from "vitest";
import {
  matchExternalReference,
  recordExternalReference,
  supersedeExternalReference,
  type GeographicReferenceRecord,
} from "./externalReferences";

const at = "2026-12-15T00:00:00Z";

describe("recordExternalReference", () => {
  it("creates one record per canonical identity and deduplicates a reference", () => {
    let records: GeographicReferenceRecord[] = [];
    records = recordExternalReference(records, { name: "New York City", region: "NY", country: "US" }, { provider: "nominatim", externalId: "osm:1", verifiedAt: at });
    records = recordExternalReference(records, { name: "new york city ", region: "New York", country: "United States" }, { provider: "nominatim", externalId: "osm:1", verifiedAt: at });
    expect(records).toHaveLength(1);
    expect(records[0].references).toHaveLength(1);
    expect(records[0].identityKey).toBe("new york city|NY|us");
  });

  it("keeps same-named cities in different regions apart", () => {
    let records: GeographicReferenceRecord[] = [];
    records = recordExternalReference(records, { name: "Salem", region: "NH", country: "US" }, { provider: "nominatim", externalId: "osm:nh", verifiedAt: at });
    records = recordExternalReference(records, { name: "Salem", region: "MA", country: "US" }, { provider: "nominatim", externalId: "osm:ma", verifiedAt: at });
    expect(records).toHaveLength(2);
  });

  it("moves a provider ID seen under another spelling instead of duplicating the city", () => {
    let records: GeographicReferenceRecord[] = [];
    records = recordExternalReference(records, { name: "Saint Louis", region: "MO", country: "US" }, { provider: "photon", externalId: "p:1", verifiedAt: at });
    records = recordExternalReference(records, { name: "St. Louis", region: "MO", country: "US" }, { provider: "photon", externalId: "p:1", verifiedAt: at });
    // Both spellings normalize to one identity, so there is still one record.
    expect(records).toHaveLength(1);
  });

  it("does not let a provider ID become the identity of a record", () => {
    const records = recordExternalReference([], { name: "Boston", region: "MA", country: "US" }, { provider: "nominatim", externalId: "osm:boston", verifiedAt: at });
    expect(records[0].identityKey).toBe("boston|MA|us");
    expect(records[0].references[0].externalId).toBe("osm:boston");
  });
});

describe("matchExternalReference", () => {
  const records: GeographicReferenceRecord[] = [
    {
      identity: { name: "Boston", region: "MA", country: "US" },
      identityKey: "boston|MA|US",
      references: [
        { provider: "nominatim", externalId: "osm:old", verifiedAt: at, supersededBy: "osm:new" },
        { provider: "nominatim", externalId: "osm:new", verifiedAt: at, supersededBy: null },
      ],
    },
  ];

  it("matches a current provider ID", () => {
    expect(matchExternalReference("nominatim", "osm:new", records)).toMatchObject({ status: "matched", provider: "nominatim" });
  });

  it("follows a superseded ID to its replacement", () => {
    const match = matchExternalReference("nominatim", "osm:old", records);
    expect(match.status).toBe("matched");
    if (match.status !== "matched") return;
    expect(match.record.references.some((ref) => ref.externalId === "osm:new")).toBe(true);
  });

  it("reports a miss for an unknown ID or a different provider", () => {
    expect(matchExternalReference("nominatim", "osm:missing", records)).toEqual({ status: "missing" });
    expect(matchExternalReference("photon", "osm:new", records)).toEqual({ status: "missing" });
  });

  it("terminates on a cycle instead of hanging", () => {
    const cyclic: GeographicReferenceRecord[] = [
      { identity: { name: "X", region: "AA", country: "US" }, identityKey: "x|AA|US", references: [{ provider: "p", externalId: "a", verifiedAt: at, supersededBy: "b" }] },
      { identity: { name: "Y", region: "BB", country: "US" }, identityKey: "y|BB|US", references: [{ provider: "p", externalId: "b", verifiedAt: at, supersededBy: "a" }] },
    ];
    expect(matchExternalReference("p", "a", cyclic)).toEqual({ status: "missing" });
  });
});

describe("supersedeExternalReference", () => {
  it("re-points the old ID to the new one", () => {
    const records = recordExternalReference([], { name: "Austin", region: "TX", country: "US" }, { provider: "nominatim", externalId: "old", verifiedAt: at });
    const updated = supersedeExternalReference(records, "nominatim", "old", "new");
    expect(updated[0].references[0].supersededBy).toBe("new");
    expect(matchExternalReference("nominatim", "old", updated)).toEqual({ status: "missing" });
  });
});
