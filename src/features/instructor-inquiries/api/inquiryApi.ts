import { supabase } from "../../../lib/supabase";
import { clearSessionToken, readSessionToken } from "./guestSession";

export type InquiryErrorCode = "rate_limited" | "unavailable" | "invalid" | "request_failed";

export class InquiryError extends Error {
  constructor(
    readonly code: InquiryErrorCode,
    message: string,
    readonly retryAfter?: number
  ) {
    super(message);
    this.name = "InquiryError";
  }
}

export type InquiryMessage = {
  seq: number;
  side: "requester" | "provider";
  role: "requester" | "instructor" | "delegate";
  author: string;
  /** Owner view only: the username of the delegate who wrote a team reply. */
  replied_by?: string | null;
  mine: boolean;
  body: string;
  created_at: string;
};

export type InquiryEvent = {
  seq: number;
  from: string | null;
  to: string;
  actor_side: string;
  actor_role: string;
  created_at: string;
};

export type InquiryThread = {
  id: string;
  status: string;
  instructor: { id: string; name: string; slug: string };
  requester_name: string;
  service: string;
  offer_id: string | null;
  style: { id: string; name: string; slug: string } | null;
  level: string | null;
  participants: number;
  preferred_date: string | null;
  preferred_time: string | null;
  time_zone: string | null;
  format: string;
  location: string | null;
  budget_note: string | null;
  viewed_at: string | null;
  first_response_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  message_count: number;
  messages: InquiryMessage[];
  events: InquiryEvent[];
  /** Owner view only: the current delegate, or null when nobody is assigned. */
  assignee?: InquiryAssignee | null;
  /** Owner view only, thread reads: every grant on this inquiry, oldest first. */
  assignment_history?: InquiryAssignmentRecord[];
  /** Delegate list only: when the current grant started. */
  assigned_at?: string;
};

export type InquiryAssignee = { username: string | null; assigned_at: string };

export type InquiryAssignmentRecord = {
  delegate: string | null;
  assigned_by: string | null;
  assigned_at: string;
  ended_at: string | null;
  ended_by: string | null;
  ended_reason: "revoked" | "replaced" | "authority_ended" | null;
};

export type InquiryExchangeResult = {
  status: "ok";
  inquiry_id: string;
  instructor_id: string;
  instructor_slug: string;
  instructor_name: string;
};

type GuestAction = "exchange" | "replace" | "read" | "reply" | "cancel" | "signout";
type GuestResponse = {
  status?: unknown;
  error?: unknown;
  retry_after?: unknown;
  id?: unknown;
  inquiry_id?: unknown;
};

const SESSION_HEADER = "x-inquiry-session";


async function failure(error: unknown): Promise<InquiryError> {
  const response =
    error instanceof Error && "context" in error && error.context instanceof Response
      ? error.context
      : null;
  if (response?.status === 429) {
    const wait = Number(response.headers.get("Retry-After")) || 600;
    return new InquiryError(
      "rate_limited",
      `Too many attempts from here. Try again in ${Math.ceil(wait / 60)} minutes.`,
      wait
    );
  }
  if (response?.status === 409) {
    return new InquiryError("unavailable", "This instructor isn’t taking inquiries right now.");
  }
  if (response?.status === 400 || response?.status === 401 || response?.status === 403) {
    const body = (await response.json().catch(() => null)) as GuestResponse | null;
    return new InquiryError(
      "invalid",
      typeof body?.error === "string" ? body.error : "This link isn’t available."
    );
  }
  return new InquiryError("request_failed", "We couldn’t reach Salsa Segura. Please try again.");
}

async function invoke(
  action: GuestAction,
  body: Record<string, unknown>,
  sessionToken?: string
): Promise<GuestResponse> {
  const { data, error } = await supabase.functions.invoke("instructor-inquiry-guest", {
    body: { action, ...body },
    headers: sessionToken ? { [SESSION_HEADER]: sessionToken } : undefined,
  });
  if (error) throw await failure(error);
  const result = (data ?? {}) as GuestResponse;
  const inquiryId = body.inquiry_id;
  if (typeof inquiryId === "string" && sessionToken && readSessionToken(inquiryId) === sessionToken &&
      (result.status === "invalid" || (action === "signout" && result.status === "ok"))) {
    clearSessionToken(inquiryId);
  }
  return result;
}

function errorFromStatus(data: GuestResponse): InquiryError | null {
  if (data.status === "rate_limited") {
    const wait = Number(data.retry_after) || 600;
    return new InquiryError(
      "rate_limited",
      `Too many attempts from here. Try again in ${Math.ceil(wait / 60)} minutes.`,
      wait
    );
  }
  if (data.status === "unavailable") {
    return new InquiryError("unavailable", "This instructor isn’t taking inquiries right now.");
  }
  if (data.status === "invalid") {
    return new InquiryError("invalid", "This link isn’t available.");
  }
  return null;
}

/** Exchange a fragment link token. The caller supplies a fresh opaque session token. */
export async function exchangeInquiryLink(
  linkToken: string,
  sessionToken: string
): Promise<InquiryExchangeResult> {
  const data = await invoke("exchange", { link_token: linkToken }, sessionToken);
  const statusError = errorFromStatus(data);
  if (statusError) throw statusError;
  if (data.status !== "ok" || typeof data.inquiry_id !== "string") {
    throw new InquiryError("invalid", "This link has already been used or has expired.");
  }
  return data as InquiryExchangeResult;
}

/** Always resolves for a matched or unmatched address; the response is identical. */
export async function requestInquiryReplacement(email: string): Promise<void> {
  const data = await invoke("replace", { email });
  const statusError = errorFromStatus(data);
  if (statusError) throw statusError;
  if (data.status !== "ok") {
    throw new InquiryError("request_failed", "We couldn’t request a new link. Please try again.");
  }
}

export async function readInquiry(
  inquiryId: string,
  sessionToken: string
): Promise<InquiryThread> {
  const data = await invoke("read", { inquiry_id: inquiryId }, sessionToken);
  const statusError = errorFromStatus(data);
  if (statusError) throw statusError;
  if (!data.id) throw new InquiryError("request_failed", "We couldn’t load this inquiry.");
  return data as unknown as InquiryThread;
}

export async function replyToInquiry(
  inquiryId: string,
  sessionToken: string,
  body: string,
  clientKey?: string
): Promise<InquiryThread> {
  const data = await invoke(
    "reply",
    { inquiry_id: inquiryId, body, ...(clientKey ? { client_key: clientKey } : {}) },
    sessionToken
  );
  const statusError = errorFromStatus(data);
  if (statusError) throw statusError;
  if (!data.id) throw new InquiryError("request_failed", "We couldn’t send your reply.");
  return data as unknown as InquiryThread;
}

export async function cancelInquiry(
  inquiryId: string,
  sessionToken: string
): Promise<InquiryThread> {
  const data = await invoke("cancel", { inquiry_id: inquiryId }, sessionToken);
  const statusError = errorFromStatus(data);
  if (statusError) throw statusError;
  if (!data.id) throw new InquiryError("request_failed", "We couldn’t cancel this inquiry.");
  return data as unknown as InquiryThread;
}

export async function signOutOfInquiry(
  inquiryId: string,
  sessionToken: string,
  all = false
): Promise<void> {
  const data = await invoke("signout", { inquiry_id: inquiryId, all }, sessionToken);
  const statusError = errorFromStatus(data);
  if (statusError) throw statusError;
  if (data.status !== "ok") throw new InquiryError("invalid", "This session has expired.");
}