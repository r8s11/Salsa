// Pure facts for comparing up to three events (session 354). Each row keeps
// what is recorded and says "Not listed" when it is absent: an unknown price
// or venue is never ranked, guessed or shown as free.

import type { ScheduleXEvent } from "./types";

export const COMPARE_LIMIT = 3;

export type CompareFieldState = "known" | "unknown";

export interface CompareFact {
  field: "date" | "cost" | "style" | "venue";
  state: CompareFieldState;
  value: string;
}

export interface EventComparison {
  event: ScheduleXEvent;
  facts: CompareFact[];
  /** A stable, explainable order key: the start time, never a score. */
  sortKey: string;
}

const NOT_LISTED = "Not listed";

function dateFact(event: ScheduleXEvent): CompareFact {
  const [date = "", time = ""] = (event.start ?? "").split(" ");
  return date ? { field: "date", state: "known", value: `${date} ${time}`.trim() } : { field: "date", state: "unknown", value: NOT_LISTED };
}

function costFact(event: ScheduleXEvent): CompareFact {
  // Same rule as the event modal (session 359): only a recorded free price is
  // free; a recorded amount is shown as-is; nothing recorded is unknown.
  if (event.priceType === "free") return { field: "cost", state: "known", value: "Free" };
  if (event.priceAmount != null) return { field: "cost", state: "known", value: `$${event.priceAmount}` };
  return { field: "cost", state: "unknown", value: NOT_LISTED };
}

function styleFact(event: ScheduleXEvent): CompareFact {
  const styles = event.danceStyles ?? [];
  return styles.length > 0
    ? { field: "style", state: "known", value: styles.join(", ") }
    : { field: "style", state: "unknown", value: NOT_LISTED };
}

function venueFact(event: ScheduleXEvent): CompareFact {
  const name = event.publicEntities?.venue?.name ?? event.location;
  return name
    ? { field: "venue", state: "known", value: name }
    : { field: "venue", state: "unknown", value: NOT_LISTED };
}

/** Facts for one event, in the fixed row order date, cost, style, venue. */
export function compareEventFacts(event: ScheduleXEvent): CompareFact[] {
  return [dateFact(event), costFact(event), styleFact(event), venueFact(event)];
}

/**
 * Adds an event to the comparison, keeping at most three. A repeat is a no-op,
 * so adding the same event twice never hides another. Order is by start time
 * (`sortKey`) so the list explains itself; unknown facts do not affect it.
 */
export function addToComparison(current: ScheduleXEvent[], next: ScheduleXEvent): ScheduleXEvent[] {
  if (current.some((event) => String(event.id) === String(next.id))) return current;
  return [...current, next]
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, COMPARE_LIMIT);
}

/** Removes one event; the remaining ones keep their order. */
export function removeFromComparison(current: ScheduleXEvent[], id: ScheduleXEvent["id"]): ScheduleXEvent[] {
  return current.filter((event) => String(event.id) !== String(id));
}

/** One comparison per event, in sort order. */
export function buildComparison(events: ScheduleXEvent[]): EventComparison[] {
  return [...events]
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, COMPARE_LIMIT)
    .map((event) => ({ event, facts: compareEventFacts(event), sortKey: event.start }));
}
