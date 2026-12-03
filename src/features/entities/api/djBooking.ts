import { supabase } from "../../../lib/supabase";

export const DJ_BOOKING_EVENT_TYPES = [
  ["social", "Social"],
  ["workshop", "Workshop or class"],
  ["concert", "Concert"],
  ["festival", "Festival or congress"],
  ["private_party", "Private party"],
  ["wedding", "Wedding"],
  ["corporate", "Corporate event"],
  ["other", "Other"],
] as const;

export type DjBookingEventType = (typeof DJ_BOOKING_EVENT_TYPES)[number][0];

export type DjBookingInquiry = {
  dj_slug: string;
  name: string;
  email: string;
  organization: string;
  event_date: string;
  event_location: string;
  event_type: DjBookingEventType;
  message: string;
  /** Spam trap: people never see or fill it. */
  website: string;
  elapsed_ms: number;
};

export class DjBookingError extends Error {
  constructor(readonly code: "rate_limited" | "unavailable" | "invalid" | "request_failed", message: string, readonly retryAfter?: number) {
    super(message);
    this.name = "DjBookingError";
  }
}

export async function submitDjBookingInquiry(input: DjBookingInquiry): Promise<void> {
  const { data, error } = await supabase.functions.invoke("dj-booking-inquiry", { body: input });
  if (error) {
    const response = error.context instanceof Response ? error.context : null;
    if (response?.status === 429) {
      const wait = Number(response.headers.get("Retry-After")) || 600;
      throw new DjBookingError("rate_limited", `Too many inquiries from here. Your message is still in the form; try again in ${Math.ceil(wait / 60)} minutes.`, wait);
    }
    if (response?.status === 409) throw new DjBookingError("unavailable", "This DJ isn’t taking inquiries through Salsa Segura right now.");
    if (response?.status === 400) {
      const body = await response.json().catch(() => null) as { error?: unknown } | null;
      throw new DjBookingError("invalid", typeof body?.error === "string" ? body.error : "Check the highlighted details and try again.");
    }
    throw new DjBookingError("request_failed", "We couldn’t send your inquiry. Your message is still in the form; please try again.");
  }
  if ((data as { status?: unknown } | null)?.status !== "received") {
    throw new DjBookingError("request_failed", "We couldn’t send your inquiry. Please try again.");
  }
}
