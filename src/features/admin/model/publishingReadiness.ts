import { QUALITY_ISSUE_LABEL, type QualityGap } from "./quality";

export type ReadinessItem = {
  issue: string;
  label: string;
  /** A blocking item stops publication; an advisory one only helps. */
  kind: "blocking" | "recommended" | "optional";
  message: string;
};

export type Readiness = {
  /** True only when nothing blocks: a recommendation never does. */
  ready: boolean;
  blocking: ReadinessItem[];
  advisory: ReadinessItem[];
};

const MESSAGE: Record<string, string> = {
  title: "Add an event title.",
  event_date: "Choose the date the event happens.",
  city: "Choose the city.",
  event_type: "Choose at least one event type.",
  location: "Name the venue or place.",
  event_time: "Add a start time so guests know when to arrive.",
  description: "Describe the night so people know what to expect.",
  image_url: "Add a flyer so the event stands out in the calendar.",
  host: "Name the host or organizer.",
  price_type: "Say whether it is free or paid.",
  dance_styles: "Tag the dance styles so it shows up in style filters.",
};

/**
 * What is left before an event can be published.
 *
 * It reads the one quality model (`checkSubmissionQuality`) instead of
 * re-listing the rules, so the checklist and the moderation view always agree.
 * Only a `required` gap blocks; a recommendation or an optional field is
 * listed but never stops publication. Approval requirement is not a field
 * problem: it comes from the event's status, which the caller knows.
 */
export function publishingReadiness(gaps: readonly QualityGap[]): Readiness {
  const toItem = (gap: QualityGap): ReadinessItem => ({
    issue: gap.issue,
    label: QUALITY_ISSUE_LABEL[gap.issue] ?? gap.issue,
    // The gap's tier is the reason; the item's kind is what the reader sees.
    kind: gap.tier === "required" ? "blocking" : gap.tier,
    message: MESSAGE[gap.issue] ?? `Complete ${QUALITY_ISSUE_LABEL[gap.issue] ?? gap.issue}.`,
  });
  const blocking = gaps.filter((gap) => gap.tier === "required").map(toItem);
  const advisory = gaps.filter((gap) => gap.tier !== "required").map(toItem);
  return { ready: blocking.length === 0, blocking, advisory };
}
