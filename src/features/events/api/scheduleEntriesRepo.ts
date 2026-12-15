import { supabase } from "../../../lib/supabase";

/**
 * Schedule entries of one event: the program segments (class, social, DJ set…)
 * stored by `event_schedule_entries` (session 559).
 *
 * Every call takes the parent event id and filters by it, so managing an
 * event's programming never reads or writes another event. Ordering is the
 * explicit `sort_order`, not the start time, so two segments can share a time
 * slot in different spaces and still keep a chosen order.
 */
export type ScheduleEntry = {
  id: string;
  event_id: string;
  local_date: string;
  starts_at: string;
  ends_at: string | null;
  sort_order: number;
  title: string;
  description: string | null;
  kind: string;
  space: string | null;
  visibility: "public" | "internal";
};

export type ScheduleEntryInput = Pick<
  ScheduleEntry,
  "local_date" | "starts_at" | "title"
> & Partial<Pick<ScheduleEntry, "ends_at" | "description" | "kind" | "space" | "visibility">>;

const COLUMNS =
  "id, event_id, local_date, starts_at, ends_at, sort_order, title, description, kind, space, visibility";
const TABLE = "event_schedule_entries";

/** One event's entries, in their explicit order. */
export async function fetchScheduleEntries(eventId: string): Promise<ScheduleEntry[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(COLUMNS)
    .eq("event_id", eventId)
    .order("local_date")
    .order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []) as ScheduleEntry[];
}

/** Adds an entry at the end of the event's list and returns it. */
export async function createScheduleEntry(
  eventId: string,
  input: ScheduleEntryInput
): Promise<ScheduleEntry> {
  const existing = await fetchScheduleEntries(eventId);
  const nextOrder = existing.reduce((max, entry) => Math.max(max, entry.sort_order), -1) + 1;
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...input, event_id: eventId, sort_order: nextOrder })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return data as ScheduleEntry;
}

/** Changes fields of one entry of this event (never its parent). */
export async function updateScheduleEntry(
  eventId: string,
  entryId: string,
  changes: Partial<ScheduleEntryInput>
): Promise<ScheduleEntry> {
  const { data, error } = await supabase
    .from(TABLE)
    .update(changes)
    .eq("id", entryId)
    .eq("event_id", eventId)
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return data as ScheduleEntry;
}

/**
 * Reorders the event's entries to the given id order. Writes each entry's
 * index under the same event filter; ids not in this event are ignored.
 */
export async function reorderScheduleEntries(
  eventId: string,
  orderedIds: readonly string[]
): Promise<void> {
  const results = await Promise.all(
    orderedIds.map((id, index) =>
      supabase.from(TABLE).update({ sort_order: index }).eq("id", id).eq("event_id", eventId)
    )
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) throw new Error(failed.error.message);
}

/**
 * The public program of one event, as an attendee reads it: only public
 * segments, ordered. The row policy returns nothing for a non-approved event,
 * so an unapproved event simply has no program.
 */
export async function fetchPublicSchedule(eventId: string): Promise<PublicSegment[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, local_date, starts_at, ends_at, title, description, kind, space")
    .eq("event_id", eventId)
    .eq("visibility", "public")
    .order("local_date")
    .order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []) as PublicSegment[];
}

export type PublicSegment = Pick<
  ScheduleEntry,
  "id" | "local_date" | "starts_at" | "ends_at" | "title" | "description" | "kind" | "space"
>;

export async function deleteScheduleEntry(eventId: string, entryId: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq("id", entryId).eq("event_id", eventId);
  if (error) throw new Error(error.message);
}
