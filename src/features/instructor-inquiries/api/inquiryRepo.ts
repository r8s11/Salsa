import { supabase } from "../../../lib/supabase";
import type { InquiryStatus, InquirySummary, ProviderMove } from "../model";
import { InquiryError, type InquiryThread } from "./inquiryApi";

/**
 * The one answer for a missing inquiry, someone else's inquiry and a listing
 * the caller does not control. Pages show the same state for all of them.
 */
export class InquiryUnavailableError extends Error {
  constructor() {
    super("This conversation isn’t available.");
    this.name = "InquiryUnavailableError";
  }
}

/** True for every answer that must read as "This conversation isn't available", including an expired guest session. */
export function isInquiryUnavailable(error: unknown): boolean {
  return error instanceof InquiryUnavailableError || (error instanceof InquiryError && error.code === "invalid");
}

// P0002: the RPCs' shared "Inquiry not found."; 22P02: an id in the URL that is not a UUID.
const UNAVAILABLE_CODES = new Set(["P0002", "22P02"]);

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.code && UNAVAILABLE_CODES.has(error.code)) throw new InquiryUnavailableError();
    throw new Error(error.message || "Something went wrong. Try again.");
  }
  return data as T;
}

export type PageCursor = { created_at: string; id: string };
export const INQUIRY_PAGE_SIZE = 20;

const cursorArgs = (before?: PageCursor) => ({
  p_before_created: before?.created_at ?? null,
  p_before_id: before?.id ?? null,
  p_limit: INQUIRY_PAGE_SIZE,
});

// Signed-in student
export const fetchMyInquiries = (before?: PageCursor) =>
  call<InquirySummary[]>("my_instructor_inquiries", cursorArgs(before));
export const readMyInquiry = (id: string) => call<InquiryThread>("my_instructor_inquiry", { p_inquiry_id: id });
export const replyToMyInquiry = (id: string, body: string, clientKey: string) =>
  call<InquiryThread>("my_instructor_inquiry_reply", { p_inquiry_id: id, p_body: body, p_client_key: clientKey });
export const cancelMyInquiry = (id: string) => call<InquiryThread>("my_instructor_inquiry_cancel", { p_inquiry_id: id });

// Verified instructor
export const fetchInstructorInbox = (instructorId: string, status: InquiryStatus | null, before?: PageCursor) =>
  call<InquirySummary[]>("instructor_inquiry_inbox", { p_instructor_id: instructorId, p_status: status, ...cursorArgs(before) });
export const readProviderInquiry = (id: string) => call<InquiryThread>("instructor_inquiry_read", { p_inquiry_id: id });
export const replyToProviderInquiry = (id: string, body: string, clientKey: string) =>
  call<InquiryThread>("instructor_inquiry_reply", { p_inquiry_id: id, p_body: body, p_client_key: clientKey });
export const setProviderInquiryStatus = (id: string, status: ProviderMove) =>
  call<InquiryThread>("instructor_inquiry_set_status", { p_inquiry_id: id, p_status: status });

export type InquiryFormPayload = {
  instructor_slug: string;
  name: string;
  email: string | null;
  service: string;
  style_id: string | null;
  level: string | null;
  participants: number;
  preferred_date: string | null;
  preferred_time: string | null;
  time_zone: string | null;
  format: string;
  location: string | null;
  budget_note: string | null;
  details: string | null;
  offer_id: string | null;
  /** Spam trap: people never see or fill it. */
  website: string;
  elapsed_ms: number;
};

/** Sends the form to the intake function. A member's thread path comes back; a guest gets email. */
export async function submitInstructorInquiry(payload: InquiryFormPayload): Promise<{ threadPath: string | null }> {
  const { data, error } = await supabase.functions.invoke("instructor-inquiry", { body: payload });
  if (error) {
    const response = "context" in error && error.context instanceof Response ? error.context : null;
    if (response?.status === 429) {
      const wait = Number(response.headers.get("Retry-After")) || 600;
      throw new InquiryError("rate_limited", `Too many inquiries from here. Your answers are still in the form; try again in ${Math.ceil(wait / 60)} minutes.`, wait);
    }
    if (response?.status === 409) throw new InquiryError("unavailable", "This instructor is not taking new inquiries right now.");
    if (response?.status === 400) {
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
      throw new InquiryError("invalid", typeof body?.error === "string" ? body.error : "Check the highlighted details and try again.");
    }
    throw new InquiryError("request_failed", "We couldn’t send your inquiry. Your answers are still in the form; please try again.");
  }
  const result = (data ?? {}) as { status?: unknown; thread_path?: unknown };
  if (result.status !== "received") throw new InquiryError("request_failed", "We couldn’t send your inquiry. Please try again.");
  return { threadPath: typeof result.thread_path === "string" && result.thread_path.startsWith("/account/inquiries/") ? result.thread_path : null };
}
