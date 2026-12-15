import type { AttendeeCategory } from "./attendance";

/** The fields a guest-list search reads; only what an organizer already sees. */
type SearchableAttendee = {
  displayName: string;
  email: string | null;
  notes: string | null;
  category: AttendeeCategory;
};

/**
 * The guest list narrowed by a free-text search and a category.
 *
 * One pure filter for the page so the visible rows and the count always agree
 * with each other: the query matches the name, email or notes (case and
 * surrounding space ignored), and "all" keeps every category. No result means
 * no match for what was asked, which the page states separately from "no
 * attendees yet".
 */
export function filterAttendees<T extends SearchableAttendee>(
  attendees: readonly T[],
  query: string,
  category: AttendeeCategory | "all"
): T[] {
  const needle = query.trim().toLocaleLowerCase();
  return attendees.filter((attendee) => {
    if (category !== "all" && attendee.category !== category) return false;
    if (!needle) return true;
    return [attendee.displayName, attendee.email ?? "", attendee.notes ?? ""].some((field) =>
      field.toLocaleLowerCase().includes(needle)
    );
  });
}
