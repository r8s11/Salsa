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

/** Errors from the save RPCs; one generic message for unknown/archived. */
export class InstructorSaveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InstructorSaveError";
  }
}
