import type { EventType, City } from "../../../types/events";
import { NYC_CITY, isSubLocation, normalizeSubLocation, type SubLocation } from "../../metros/model/sublocation";
import { normalizeNeighborhood } from "../../metros/model/neighborhood";
import { selectedEventTypes } from "../../events/model/eventTypeSelection";

export type SubmitForm = {
  title: string;
  description: string;
  event_type: EventType | "";
  /** Full ordered selection; `event_type` is its first member. At least one is required. */
  event_types?: EventType[];
  city: City;
  /** Curated neighborhood slug, if assigned. */
  neighborhood?: string | null;
  /** Optional NYC borough slug; "" means All NYC. Only valid when `city` is New York City. */
  sublocation?: SubLocation | "";
  event_date: string;
  event_time: string;
  location: string;
  address: string;
  price_type: "free" | "paid" | "";
  price_amount: string;
  /** Optional practical facts; "" means unrecorded. */
  dress_code: string;
  arrival_note: string;
  accessibility_note: string;
  age_limit: string;
  rsvp_link: string;
  submitter_name: string;
  submitter_email: string;
  recurrence: "weekly" | "";
  dance_styles: string[];
};

/** Borough rule shared by every writer: blank always passes; a value needs NYC and a known slug. */
export function subLocationError(city: string, sublocation: string | null | undefined): string | null {
  if (!sublocation) return null;
  if (city !== NYC_CITY) return "Boroughs only apply to New York City events.";
  if (!isSubLocation(sublocation)) return "Choose a borough from the list, or leave it as All NYC.";
  return null;
}

export const buildInitialForm = (city: City): SubmitForm => ({
  title: "",
  description: "",
  event_type: "",
  event_types: [],
  city,
  sublocation: "",
  neighborhood: null,
  event_date: "",
  event_time: "",
  location: "",
  address: "",
  price_type: "",
  price_amount: "",
  dress_code: "",
  arrival_note: "",
  accessibility_note: "",
  age_limit: "",
  rsvp_link: "",
  submitter_name: "",
  submitter_email: "",
  recurrence: "",
  dance_styles: [],
});

export const TITLE_MAX_LENGTH = 120;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const OTHER_TEXT_MAX_LENGTH = 300;
export const DANCE_STYLES_MAX_COUNT = 10;

/**
 * Mirrors the database rule in
 * supabase/manual/submission-emails/002_anon_submitter_contact_required.sql and the
 * Edge Functions' normalizeEmail(). Plausibility only — no regex proves
 * deliverability.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * `isAnonymous` gates the submitter-contact rules. An authenticated submitter
 * is reachable through their account (`submitter_id` -> `auth.users.email`),
 * so the form's free-text fields are genuinely optional for them. An
 * anonymous submitter has no account: these two fields are the only way to
 * send them a confirmation, approval, or rejection notice, which makes them
 * required rather than nice-to-have.
 *
 * Defaults to `false` so existing authenticated/admin callers are unaffected.
 */
export function validateSubmitForm(form: SubmitForm, isAnonymous = false): string | null {
  if (isAnonymous) {
    if (form.submitter_name.trim() === "") {
      return "Please enter your name so we can credit and contact you about this event.";
    }
    if (form.submitter_email.trim() === "") {
      return "Please enter your email so we can tell you when your event has been reviewed.";
    }
    if (!EMAIL_PATTERN.test(form.submitter_email.trim())) {
      return "Please enter a valid email address (e.g. you@example.com).";
    }
  }

  if (selectedEventTypes(form).length === 0) return "Choose an event type.";

  const boroughError = subLocationError(form.city, form.sublocation);
  if (boroughError) return boroughError;
  if (
    form.neighborhood?.trim() &&
    normalizeNeighborhood(
      form.city,
      normalizeSubLocation(form.city, form.sublocation),
      form.neighborhood
    ) === null
  ) {
    return "Choose a neighborhood from the list for this city and borough.";
  }

  // Length caps (spam friction)
  if (form.title.length > TITLE_MAX_LENGTH) {
    return `Event title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }
  if (form.description.length > DESCRIPTION_MAX_LENGTH) {
    return `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }
  if (form.location.length > OTHER_TEXT_MAX_LENGTH) {
    return `Venue name must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  }
  if (form.address.length > OTHER_TEXT_MAX_LENGTH) {
    return `Address must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  }
  if (form.rsvp_link.length > OTHER_TEXT_MAX_LENGTH) {
    return `RSVP link must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  }
  if (form.submitter_name.length > OTHER_TEXT_MAX_LENGTH) {
    return `Your name must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  }
  if (form.submitter_email.length > OTHER_TEXT_MAX_LENGTH) {
    return `Your email must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  }

  // Validate price amount when price type is "paid"
  if (form.price_type === "paid") {
    if (!form.price_amount || form.price_amount.trim() === "") {
      return "Please enter a price amount for paid events.";
    }
    const price = parseFloat(form.price_amount);
    if (isNaN(price) || price <= 0) {
      return "Price amount must be a positive number.";
    }
  }

  // Validate dance styles count
  if (form.dance_styles.length > DANCE_STYLES_MAX_COUNT) {
    return `You can select up to ${DANCE_STYLES_MAX_COUNT} dance styles.`;
  }

  // Validate RSVP link if provided
  if (form.rsvp_link && form.rsvp_link.trim() !== "") {
    try {
      const url = new URL(form.rsvp_link);
      if (!url.protocol.startsWith("http")) {
        return "RSVP link must be a valid HTTP or HTTPS URL.";
      }
    } catch {
      return "Please enter a valid URL for the RSVP link (e.g., https://example.com).";
    }
  }

  return null;
}

export type SubmitFieldName =
  | "title"
  | "event_type"
  | "city"
  | "sublocation"
  | "neighborhood"
  | "event_date"
  | "description"
  | "location"
  | "address"
  | "price_amount"
  | "rsvp_link"
  | "dance_styles"
  | "submitter_name"
  | "submitter_email";

export type SubmitFieldErrors = Partial<Record<SubmitFieldName, string>>;

/**
 * All-at-once sibling of `validateSubmitForm`. `/submit` uses this — every
 * invalid field is reported together instead of one message at a time, so a
 * single failed attempt shows every problem instead of forcing repeated
 * round trips. `validateSubmitForm` itself is untouched: `adminEventForm.ts`
 * and `UserEventEditPage.tsx` still call it and depend on its first-error
 * `string | null` contract.
 *
 * Rules are the same ones `validateSubmitForm` enforces, plus `title` and
 * `event_date` presence (previously relied on the browser's native
 * `required`, which no longer runs once the form carries `noValidate`) and
 * `event_type` / `city` presence (previously visually marked `*` but never
 * actually checked).
 *
 * No future-date restriction: nothing in the product enforces a
 * future-only event date today, and the P2-4 audit found no evidence such a
 * rule ever existed. Adding one now would be new, unrequested scope.
 */
export function validateSubmitFormFields(form: SubmitForm, isAnonymous = false): SubmitFieldErrors {
  const errors: SubmitFieldErrors = {};

  if (form.title.trim() === "") {
    errors.title = "Please enter an event title.";
  } else if (form.title.length > TITLE_MAX_LENGTH) {
    errors.title = `Event title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }

  if (selectedEventTypes(form).length === 0) {
    errors.event_type = "Choose an event type.";
  }

  // `city` is a metro slug (or ""), seeded from useCity().city — which can
  // be null while the metro context is still resolving or the visitor has
  // no city nearby. Callers coerce a null city to "" before building the
  // draft, so this check catches both that case and any other draft built
  // without a resolved city, matching the "* Required" contract the field
  // displays visually. See validation.test.ts for a forced-empty-city case.
  if (!form.city) {
    errors.city = "Choose a city.";
  }

  const boroughError = subLocationError(form.city, form.sublocation);
  if (boroughError) errors.sublocation = boroughError;
  if (
    form.neighborhood?.trim() &&
    normalizeNeighborhood(
      form.city,
      normalizeSubLocation(form.city, form.sublocation),
      form.neighborhood
    ) === null
  ) {
    errors.neighborhood = "Choose a neighborhood from the list for this city and borough.";
  }

  if (!form.event_date) {
    errors.event_date = "Choose an event date.";
  }

  if (form.description.length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }

  if (form.location.length > OTHER_TEXT_MAX_LENGTH) {
    errors.location = `Venue name must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  }

  if (form.address.length > OTHER_TEXT_MAX_LENGTH) {
    errors.address = `Address must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  }

  if (form.price_type === "paid") {
    if (!form.price_amount || form.price_amount.trim() === "") {
      errors.price_amount = "Please enter a price amount for paid events.";
    } else {
      const price = parseFloat(form.price_amount);
      if (isNaN(price) || price <= 0) {
        errors.price_amount = "Price amount must be a positive number.";
      }
    }
  }

  if (form.rsvp_link.length > OTHER_TEXT_MAX_LENGTH) {
    errors.rsvp_link = `RSVP link must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
  } else if (form.rsvp_link.trim() !== "") {
    try {
      const url = new URL(form.rsvp_link);
      if (!url.protocol.startsWith("http")) {
        errors.rsvp_link = "RSVP link must be a valid HTTP or HTTPS URL.";
      }
    } catch {
      errors.rsvp_link = "Please enter a valid URL for the RSVP link (e.g., https://example.com).";
    }
  }

  if (form.dance_styles.length > DANCE_STYLES_MAX_COUNT) {
    errors.dance_styles = `You can select up to ${DANCE_STYLES_MAX_COUNT} dance styles.`;
  }

  if (isAnonymous) {
    if (form.submitter_name.trim() === "") {
      errors.submitter_name =
        "Please enter your name so we can credit and contact you about this event.";
    } else if (form.submitter_name.length > OTHER_TEXT_MAX_LENGTH) {
      errors.submitter_name = `Your name must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
    }

    if (form.submitter_email.trim() === "") {
      errors.submitter_email =
        "Please enter your email so we can tell you when your event has been reviewed.";
    } else if (!EMAIL_PATTERN.test(form.submitter_email.trim())) {
      errors.submitter_email = "Please enter a valid email address (e.g. you@example.com).";
    } else if (form.submitter_email.length > OTHER_TEXT_MAX_LENGTH) {
      errors.submitter_email = `Your email must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
    }
  } else {
    if (form.submitter_name.length > OTHER_TEXT_MAX_LENGTH) {
      errors.submitter_name = `Your name must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
    }
    if (form.submitter_email.length > OTHER_TEXT_MAX_LENGTH) {
      errors.submitter_email = `Your email must be ${OTHER_TEXT_MAX_LENGTH} characters or fewer.`;
    }
  }

  return errors;
}
