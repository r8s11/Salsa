/** A saved instructor belongs to the signed-in member's account only. */
export interface SavedInstructor {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  city: string | null;
  state_region: string | null;
  country: string | null;
  metro_slug: string | null;
  saved_at: string;
}

/**
 * One upcoming dated occurrence from a saved instructor. The date is the
 * event's own local date; price mirrors the source event ("Price not listed"
 * maps to unknown, "Free" to free, otherwise the amount).
 */
export interface SavedOpportunity {
  event_id: string;
  title: string;
  slug: string;
  occurrence_date: string;
  instructor_id: string;
  instructor_name: string;
  instructor_slug: string;
  school: { id: string; name: string; slug: string } | null;
  venue: { id: string; name: string; slug: string } | null;
  price_state: "unknown" | "free" | "amount";
  price_amount: number | null;
  currency: string;
}

/** Errors from the save RPCs; one generic message for unknown/archived. */
export class InstructorSaveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InstructorSaveError";
  }
}
