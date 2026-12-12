import type { City, DatabaseEvent } from "../../events/model/types";
import type { EventFormDraft } from "../../events/components/EventForm";
import { buildInitialForm, validateSubmitForm } from "../../submit-event/model/validation";
import { resolveDraftTimeZone } from "../../events/components/EventForm/types";
import { fromEventDateInstant } from "../../events/model/eventDateTime";
import { eventTypeFieldsFrom, selectedEventTypes } from "../../events/model/eventTypeSelection";
import { timeZoneForDisplay } from "../../../shared/utils/timezone";
import { eventFlyerList, normalizeFlyerUrls } from "../../events/model/eventFlyers";
import { normalizeNeighborhood } from "../../metros/model/neighborhood";
import { normalizeSubLocation } from "../../metros/model/sublocation";

export type AdminEventForm = EventFormDraft;
export const HOST_MAX_LENGTH = 300;
export const INSTAGRAM_MAX_LENGTH = 100;

/** Sets the ordered flyer list and keeps the primary `image_url` equal to its first entry. */
export function withFlyerUrls<T extends { image_url: string; image_urls: string[] }>(
  form: T,
  urls: readonly string[]
): T {
  const list = normalizeFlyerUrls(urls);
  return { ...form, image_url: list[0] ?? "", image_urls: list };
}

export function buildEmptyAdminForm(city: City): AdminEventForm {
  return {
    ...buildInitialForm(city),
    sublocation: "",
    venue_id: "",
    series_id: "",
    image_url: "",
    image_urls: [],
    host: "",
    contact_email: "",
    contact_instagram: "",
    contact_website: "",
    taxonomy_term_ids: [],
  };
}

export function buildAdminFormFromEvent(event: DatabaseEvent): AdminEventForm {
  const timeZone = timeZoneForDisplay({
    event: event.time_zone,
    series: event.series_time_zone,
    venue: event.venue_time_zone,
    metro: event.city,
  });
  const { date, time } = fromEventDateInstant(event.event_date, timeZone);
  return {
    title: event.title,
    description: event.description ?? "",
    ...eventTypeFieldsFrom(event),
    city: event.city,
    sublocation: normalizeSubLocation(event.city, event.sublocation) ?? "",
    neighborhood: normalizeNeighborhood(
      event.city,
      normalizeSubLocation(event.city, event.sublocation),
      event.neighborhood
    ),
    event_date: date,
    event_time: time,
    recurrence: event.recurrence === "weekly" ? "weekly" : "",
    location: event.location ?? "",
    address: event.address ?? "",
    venue_id: event.venue_id ?? "",
    series_id: event.series_id ?? "",
    // Carried on the draft so saving resolves the same zone the form was loaded in.
    ...(event.time_zone ? { time_zone: event.time_zone } : {}),
    ...(event.venue_time_zone ? { venue_time_zone: event.venue_time_zone } : {}),
    ...(event.series_time_zone ? { series_time_zone: event.series_time_zone } : {}),
    price_type: event.price_type ?? "",
    price_amount: event.price_amount == null ? "" : String(event.price_amount),
    dress_code: event.dress_code ?? "",
    arrival_note: event.arrival_note ?? "",
    accessibility_note: event.accessibility_note ?? "",
    age_limit: event.age_limit ?? "",
    rsvp_link: event.rsvp_link ?? "",
    image_url: eventFlyerList(event)[0] ?? "",
    image_urls: eventFlyerList(event),
    host: event.host ?? "",
    contact_email: event.contact_email ?? "",
    contact_instagram: event.contact_instagram ?? "",
    contact_website: event.contact_website ?? "",
    submitter_name: "",
    submitter_email: "",
    dance_styles: [],
    taxonomy_term_ids: event.taxonomy_term_ids ?? [],
    ...(event.entity_review ? { entity_review: event.entity_review } : {}),
  };
}

export function validateAdminEventForm(form: AdminEventForm): string | null {
  if (!form.title.trim()) return "Event title is required.";
  if (selectedEventTypes(form).length === 0) return "Choose an event type.";
  if (!form.event_date) return "Choose an event date.";
  const submitFormError = validateSubmitForm({
    title: form.title,
    description: form.description,
    dress_code: form.dress_code,
    arrival_note: form.arrival_note,
    accessibility_note: form.accessibility_note,
    age_limit: form.age_limit,
    event_type: form.event_type,
    event_types: form.event_types,
    city: form.city,
    event_date: form.event_date,
    event_time: form.event_time,
    location: form.location,
    address: form.address,
    price_type: form.price_type,
    price_amount: form.price_amount,
    rsvp_link: form.rsvp_link,
    submitter_name: form.submitter_name,
    submitter_email: form.submitter_email,
    recurrence: form.recurrence,
    dance_styles: form.dance_styles,
    sublocation: form.sublocation,
    neighborhood: form.neighborhood,
  });
  if (submitFormError) return submitFormError;
  const zone = resolveDraftTimeZone(form);
  if (!zone.ok) return zone.message;
  if (form.host.length > HOST_MAX_LENGTH)
    return `Host must be ${HOST_MAX_LENGTH} characters or fewer.`;
  if (form.contact_email && !/^\S+@\S+\.\S+$/.test(form.contact_email))
    return "Contact email must be a valid email address.";
  if (form.contact_instagram.length > INSTAGRAM_MAX_LENGTH)
    return `Instagram handle must be ${INSTAGRAM_MAX_LENGTH} characters or fewer.`;
  for (const [label, value] of [
    ["Image URL", form.image_url],
    ["Contact website", form.contact_website],
  ] as const) {
    if (!value) continue;
    try {
      new URL(value);
    } catch {
      return `${label} must be a valid URL.`;
    }
  }
  return null;
}
