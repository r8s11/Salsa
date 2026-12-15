/**
 * Explainable metro assignment decisions (session 434).
 *
 * Every automatic assignment keeps why it was made, next to what it decided:
 *
 *   - the metro and the source (identity, slug, NYC borough list, boundary);
 *   - the geographic rule and the input values it used;
 *   - the mapping or boundary dataset version, when one was involved;
 *   - the resolution timestamp and a confidence / determination status.
 *
 * It builds on the 462 record (`MetroAssignmentRecord`) instead of a second
 * model: the explanation is attached to the same history entry.
 */

import type { MetroAssignmentRecord } from "./metroAssignment";

export type AssignmentRule =
  /** Exact canonical identity tuple (name + region + country). */
  | "canonical-identity"
  /** The city text is already a registered metro slug. */
  | "registered-slug"
  /** A curated NYC borough/locality list maps to new-york-city. */
  | "nyc-locality"
  /** A versioned boundary dataset contains the city's coordinates. */
  | "boundary-containment";

export type AssignmentDetermination = "determined" | "ambiguous" | "unresolved" | "overridden";

/** One automatic decision, fully explained for an administrator. */
export type AssignmentExplanation = {
  /** The identity that was resolved. */
  input: { name: string; region: string | null; country: string | null };
  metroSlug: string | null;
  source: "automatic" | "override" | "unresolved";
  rule: AssignmentRule | null;
  /** Version of the mapping or boundary data used, when there was any. */
  datasetVersion: string | null;
  /** A one-line sentence an administrator can read without the code. */
  summary: string;
  resolvedAt: string;
  confidence: number;
  determination: AssignmentDetermination;
};

/** A plain-language sentence for one decision. */
export function explainAssignment(explanation: Omit<AssignmentExplanation, "summary">): string {
  const { input, metroSlug, rule, datasetVersion, determination } = explanation;
  const place = [input.name, input.region, input.country].filter(Boolean).join(", ");
  if (determination === "overridden") {
    return `${place} was set to ${metroSlug ?? "no metro"} by an administrator, overriding the automatic result.`;
  }
  if (!metroSlug || determination === "unresolved") {
    return `${place} is not assigned to a metro yet; it stays with its own address for review.`;
  }
  if (determination === "ambiguous") {
    return `${place} matched more than one record for ${metroSlug}; an administrator must choose.`;
  }
  switch (rule) {
    case "canonical-identity":
      return `${place} matches ${metroSlug} by its canonical city identity (name, region and country).`;
    case "registered-slug":
      return `${place} is already named as the registered metro slug ${metroSlug}.`;
    case "nyc-locality":
      return `${place} is a New York City locality, which belongs to ${metroSlug}.`;
    case "boundary-containment":
      return `${place} falls inside the ${metroSlug} boundary${datasetVersion ? ` (dataset ${datasetVersion})` : ""}.`;
    default:
      return `${place} was assigned to ${metroSlug}.`;
  }
}

/** Build a complete explanation, with its summary derived from the facts. */
export function recordAssignmentExplanation(
  explanation: Omit<AssignmentExplanation, "summary">
): AssignmentExplanation {
  return { ...explanation, summary: explainAssignment(explanation) };
}

/**
 * The explanation for a stored assignment record's latest history entry, so
 * an admin sees the same reason for a record that was persisted.
 */
export function explanationFromRecord(
  input: AssignmentExplanation["input"],
  record: MetroAssignmentRecord,
  details: { rule: AssignmentRule | null; datasetVersion?: string | null; determination?: AssignmentDetermination } = { rule: null }
): AssignmentExplanation {
  const latest = record.history[record.history.length - 1];
  const determination: AssignmentDetermination =
    details.determination ??
    (record.source === "override" ? "overridden" : record.metroSlug ? "determined" : "unresolved");
  return recordAssignmentExplanation({
    input,
    metroSlug: record.metroSlug,
    source: record.source,
    rule: details.rule,
    datasetVersion: details.datasetVersion ?? null,
    resolvedAt: latest?.at ?? record.overriddenAt ?? "",
    confidence: record.confidence,
    determination,
  });
}

/** A compact audit line for a log or admin table: time, place, result, why. */
export function assignmentAuditLine(explanation: AssignmentExplanation): string {
  return `${explanation.resolvedAt} · ${explanation.input.name} · ${explanation.metroSlug ?? "unresolved"} · ${explanation.rule ?? explanation.source} · ${explanation.determination} · ${explanation.summary}`;
}
