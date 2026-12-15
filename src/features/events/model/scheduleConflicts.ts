import type { ScheduleEntry } from "../api/scheduleEntriesRepo";

/** A candidate or stored segment, in the fields a conflict depends on. */
export type Segment = Pick<
  ScheduleEntry,
  "id" | "local_date" | "starts_at" | "ends_at" | "title" | "space"
>;

export type ScheduleConflict = {
  /** The entry the person is about to save (or has). */
  entry: Segment;
  /** The entry already stored that it overlaps. */
  with: Segment;
  /** Why it is a conflict, in the person's words. */
  message: string;
};

/** Minutes since midnight; "24:00" is the open end. */
function minutes(value: string | null): number | null {
  if (!value) return null;
  const [hour, minute] = value.split(":").map(Number);
  return Number.isFinite(hour) && Number.isFinite(minute) ? hour * 60 + minute : null;
}

/** Same room (or both without one), same date, and overlapping time. */
function overlaps(a: Segment, b: Segment): boolean {
  if (a.local_date !== b.local_date) return false;
  if ((a.space ?? null) !== (b.space ?? null)) return false;
  const aStart = minutes(a.starts_at);
  const bStart = minutes(b.starts_at);
  if (aStart === null || bStart === null) return false;
  const aEnd = minutes(a.ends_at) ?? 24 * 60;
  const bEnd = minutes(b.ends_at) ?? 24 * 60;
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Conflicts for one candidate against the stored entries of the same event.
 *
 * Two segments at the same time in different rooms are a legitimate parallel
 * track, not a conflict, which is why the space is part of the key. An entry
 * never conflicts with itself (its own stored row is skipped when editing).
 */
export function findScheduleConflicts(
  candidate: Segment,
  existing: readonly Segment[]
): ScheduleConflict[] {
  return existing
    .filter((entry) => entry.id !== candidate.id && overlaps(candidate, entry))
    .map((entry) => ({
      entry: candidate,
      with: entry,
      message: `"${candidate.title}" overlaps "${entry.title}" in ${entry.space ? `the ${entry.space}` : "the same space"} on ${entry.local_date} (${entry.starts_at.slice(0, 5)}–${entry.ends_at?.slice(0, 5) ?? "open end"}).`,
    }));
}

/**
 * Every conflict among stored entries (a whole-day check), grouped so the
 * organizer sees each clashing pair once.
 */
export function findAllConflicts(entries: readonly Segment[]): ScheduleConflict[] {
  const seen = new Set<string>();
  const conflicts: ScheduleConflict[] = [];
  for (const entry of entries) {
    for (const conflict of findScheduleConflicts(entry, entries)) {
      const [a, b] = [entry.id, conflict.with.id].sort();
      const key = `${a}:${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      conflicts.push(conflict);
    }
  }
  return conflicts;
}
