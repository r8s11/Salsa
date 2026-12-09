/**
 * A school's own class or private offer that names an instructor by id. Read
 * live from the school: the instructor page attributes it and never edits or
 * copies it. An offer with only a free-text instructor name never appears here.
 */
export type InstructorSchoolOfferKind = "class" | "private";

export type InstructorSchoolOffer = {
  id: string;
  kind: InstructorSchoolOfferKind;
  title: string;
  school: { name: string; slug: string };
  /** Weekly classes only. */
  weekday?: number;
  /** "18:30" for a weekly class. */
  start_time?: string;
  duration_minutes: number;
  /** The school's own price; null means it did not publish one. */
  price_cents: number | null;
};

/** One side of a confirmed roster: `entity_roster` returns the counterpart refs. */
export type EntityRosterKind = "school" | "instructor";
