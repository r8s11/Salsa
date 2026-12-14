// What an event page may say to someone arriving alone (session 358). It uses
// only recorded facts and reports anything else as not listed, never as a
// promise: a class being listed does not prove a partner is unnecessary, and
// a beginner-friendly tag is not a claim about the floor.

import type { ScheduleXEvent } from "./types";
import { scheduleXEventTypes } from "./eventTypeDisplay";

export type ConfidenceState = "yes" | "no" | "not_listed";

export interface SoloCue {
  id: "class" | "beginner" | "partner";
  label: string;
  state: ConfidenceState;
  value: string;
}

const YES = "Yes";
const NO = "No";
const NOT_LISTED = "Not listed";

/**
 * Three cues, each from one recorded fact:
 * - class: the event is a class or workshop (a structured, often rotating format).
 * - beginner: the event carries the beginner-friendly attribute.
 * - partner: only an explicit note (arrival or other practical text) naming a
 *   partner rule sets it; a missing note stays not listed.
 */
export function soloConfidence(event: ScheduleXEvent): SoloCue[] {
  const types = scheduleXEventTypes(event);
  const isClass = types.includes("class") || types.includes("workshop");

  const text = [event.practicalFacts?.arrival, event.practicalFacts?.age, event.description]
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .toLowerCase();
  const partner: ConfidenceState = /no partner (required|needed)|partner (is )?not (required|needed)|solo (welcome|friendly)|come alone/.test(text)
    ? "yes"
    : /bring a partner|partner required|must come with a partner/.test(text)
      ? "no"
      : "not_listed";

  // A "beginner-friendly" taxonomy attribute is the only recorded beginner signal.
  const beginner = (event.eventAttributes ?? []).some((name) => /beginner/i.test(name));

  return [
    { id: "class", label: "Class or workshop", state: isClass ? "yes" : "no", value: isClass ? YES : NO },
    { id: "beginner", label: "Beginner-friendly tag", state: beginner ? "yes" : "not_listed", value: beginner ? YES : NOT_LISTED },
    // Only an explicit note can say a partner is not required; it is never inferred.
    { id: "partner", label: "Partner needed", state: partner === "no" ? "no" : "not_listed", value: partner === "yes" ? "Not required" : partner === "no" ? "Required" : NOT_LISTED },
  ];
}
