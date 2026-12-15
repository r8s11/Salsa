import { describe, expect, it } from "vitest";
import {
  assignmentAuditLine,
  explainAssignment,
  explanationFromRecord,
  recordAssignmentExplanation,
} from "./assignmentExplanation";
import { recordAutomaticAssignment, recordOverride, recordUnresolvedAssignment } from "./metroAssignment";

const base = {
  input: { name: "Salem", region: "MA", country: "US" },
  resolvedAt: "2026-12-15T00:00:00Z",
  confidence: 1,
  determination: "determined" as const,
};

describe("explainAssignment", () => {
  it("explains an identity match", () => {
    expect(
      explainAssignment({ ...base, metroSlug: "salem-ma-us", source: "automatic", rule: "canonical-identity", datasetVersion: null })
    ).toBe("Salem, MA, US matches salem-ma-us by its canonical city identity (name, region and country).");
  });

  it("names the boundary dataset version", () => {
    expect(
      explainAssignment({ ...base, metroSlug: "boston", source: "automatic", rule: "boundary-containment", datasetVersion: "TIGER 2025" })
    ).toContain("(dataset TIGER 2025)");
  });

  it("explains an unresolved result without pretending it was assigned", () => {
    expect(
      explainAssignment({ ...base, metroSlug: null, source: "unresolved", rule: null, datasetVersion: null, determination: "unresolved" })
    ).toBe("Salem, MA, US is not assigned to a metro yet; it stays with its own address for review.");
  });

  it("explains an ambiguity and an override", () => {
    expect(
      explainAssignment({ ...base, metroSlug: "boston", source: "automatic", rule: null, datasetVersion: null, determination: "ambiguous" })
    ).toMatch(/more than one record/);
    expect(
      explainAssignment({ ...base, metroSlug: "salem-ma-us", source: "override", rule: null, datasetVersion: null, determination: "overridden" })
    ).toBe("Salem, MA, US was set to salem-ma-us by an administrator, overriding the automatic result.");
  });

  it("keeps district and country in the place name", () => {
    expect(
      explainAssignment({ ...base, input: { name: "Montréal", region: "QC", country: "CA" }, metroSlug: "montreal-qc-ca", source: "automatic", rule: "canonical-identity", datasetVersion: null })
    ).toMatch(/^Montréal, QC, CA /);
  });
});

describe("recordAssignmentExplanation / explanationFromRecord", () => {
  it("derives the summary once and keeps the facts", () => {
    const explanation = recordAssignmentExplanation({ ...base, metroSlug: "boston", source: "automatic", rule: "nyc-locality", datasetVersion: null, input: { name: "Brooklyn", region: "NY", country: "US" } });
    expect(explanation.summary).toContain("New York City locality");
    expect(explanation.metroSlug).toBe("boston");
    expect(explanation.resolvedAt).toBe(base.resolvedAt);
  });

  it("explains the latest entry of a persisted record", () => {
    const record = recordOverride(recordUnresolvedAssignment("2026-12-15T00:00:00Z"), "boston", "admin", "2026-12-15T01:00:00Z", "Postal code");
    const explanation = explanationFromRecord({ name: "Salem", region: "MA", country: "US" }, record);
    expect(explanation.determination).toBe("overridden");
    expect(explanation.resolvedAt).toBe("2026-12-15T01:00:00Z");
    expect(explanation.confidence).toBe(1);
  });

  it("marks an automatic record as determined with its rule", () => {
    const record = recordAutomaticAssignment("boston", "2026-12-15T00:00:00Z");
    expect(explanationFromRecord({ name: "Boston", region: "MA", country: "US" }, record, { rule: "canonical-identity" })).toMatchObject({
      determination: "determined",
      rule: "canonical-identity",
      resolvedAt: "2026-12-15T00:00:00Z",
    });
  });
});

describe("assignmentAuditLine", () => {
  it("puts time, place, result, rule, status and summary on one line", () => {
    const line = assignmentAuditLine(
      recordAssignmentExplanation({ ...base, metroSlug: "salem-ma-us", source: "automatic", rule: "canonical-identity", datasetVersion: null })
    );
    expect(line).toBe(
      "2026-12-15T00:00:00Z · Salem · salem-ma-us · canonical-identity · determined · Salem, MA, US matches salem-ma-us by its canonical city identity (name, region and country)."
    );
  });
});
