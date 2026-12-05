import { DELIVERY_LABELS, LEVEL_LABELS, SERVICE_LABELS, type TeachingLevel, type TeachingService } from "../entities/model/teaching";
import type { InquiryThread } from "./api/inquiryApi";

export type InquiryStatus = "new" | "viewed" | "responded" | "accepted" | "declined" | "completed" | "cancelled";
export type InquirySide = "requester" | "provider";
export type ProviderMove = "accepted" | "declined" | "completed" | "cancelled";
export type InquiryFormat = "in_person" | "virtual" | "either";

/** A thread without its messages and status history, as list RPCs return it. */
export type InquirySummary = Omit<InquiryThread, "messages" | "events">;

export const INQUIRY_STATUSES: readonly InquiryStatus[] = ["new", "viewed", "responded", "accepted", "declined", "completed", "cancelled"];

export const MY_INQUIRIES_KEY = ["my-instructor-inquiries"] as const;
/** Conversations an instructor assigned to the signed-in member. */
export const MY_ASSIGNED_INQUIRIES_KEY = ["my-assigned-inquiries"] as const;
/** Every inbox page and filter for one listing shares this prefix. */
export const instructorInboxKey = (instructorId: string) => ["instructor-inquiry-inbox", instructorId] as const;

export const STATUS_LABELS: Record<InquiryStatus, string> = {
  new: "New",
  viewed: "Viewed",
  responded: "Responded",
  accepted: "Accepted",
  declined: "Declined",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ACCEPTED_NOTE = "The instructor is willing to proceed. No time is confirmed and nothing is reserved.";

/** Plain-language meaning of each status for the person reading the thread. */
export const STATUS_HELP: Record<InquiryStatus, string> = {
  new: "Sent. The instructor has not opened it yet.",
  viewed: "The instructor has read the inquiry.",
  responded: "The instructor replied. You can keep the conversation going here.",
  accepted: ACCEPTED_NOTE,
  declined: "The instructor declined this inquiry. The conversation is closed.",
  completed: "The instructor marked this inquiry completed. The conversation is closed.",
  cancelled: "This inquiry was cancelled. The conversation is closed.",
};

export const TERMINAL_STATUSES: readonly InquiryStatus[] = ["declined", "completed", "cancelled"];

export function isTerminal(status: string): boolean {
  return (TERMINAL_STATUSES as readonly string[]).includes(status);
}

/**
 * Status moves the verified instructor may make, mirroring the 104 transition
 * matrix (instructor_inquiry_transition). Viewed and Responded happen on their
 * own when the instructor reads and replies.
 */
const PROVIDER_MOVES: Record<InquiryStatus, ProviderMove[]> = {
  new: ["cancelled"],
  viewed: ["cancelled"],
  responded: ["accepted", "declined", "cancelled"],
  accepted: ["completed", "cancelled"],
  declined: [],
  completed: [],
  cancelled: [],
};

/** Who acts on the provider side: the verified instructor, or a delegate on one assigned conversation. */
export type ProviderRole = "instructor" | "delegate";

/** A delegate may accept or decline; completing and cancelling stay with the instructor. */
const DELEGATE_MOVES: readonly ProviderMove[] = ["accepted", "declined"];

export function providerMoves(status: string, role: ProviderRole = "instructor"): ProviderMove[] {
  const moves = PROVIDER_MOVES[status as InquiryStatus] ?? [];
  return role === "delegate" ? moves.filter((move) => DELEGATE_MOVES.includes(move)) : moves;
}

/** The student may cancel any open or accepted inquiry. */
export function requesterCanCancel(status: string): boolean {
  return ["new", "viewed", "responded", "accepted"].includes(status);
}

export const MOVE_LABELS: Record<ProviderMove, string> = {
  accepted: "Mark accepted",
  declined: "Decline",
  completed: "Mark completed",
  cancelled: "Cancel inquiry",
};

/** Moves that close the conversation for both sides and need a confirmation. */
export function moveIsFinal(move: ProviderMove): boolean {
  return move !== "accepted";
}

export const FORMAT_LABELS: Record<InquiryFormat, string> = DELIVERY_LABELS;

export function serviceLabel(service: string): string {
  return SERVICE_LABELS[service as TeachingService] ?? service;
}

export function levelLabel(level: string | null): string | null {
  return level ? LEVEL_LABELS[level as TeachingLevel] ?? level : null;
}

export function formatLabel(format: string): string {
  return FORMAT_LABELS[format as InquiryFormat] ?? format;
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status as InquiryStatus] ?? status;
}

/** "Mar 4, 6:30 PM" in the reader's zone; message and activity times are instants. */
export function formatMoment(value: string): string {
  return new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** "Tue, Mar 4, 2027 · 18:30 (America/New York)": the preferred time exactly as the student entered it. */
export function formatPreferred(thread: Pick<InquiryThread, "preferred_date" | "preferred_time" | "time_zone">): string | null {
  const parts: string[] = [];
  if (thread.preferred_date) {
    const [year, month, day] = thread.preferred_date.split("-").map(Number);
    parts.push(new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }));
  }
  if (thread.preferred_time) parts.push(`${thread.preferred_time}${thread.time_zone ? ` (${thread.time_zone.replaceAll("_", " ")})` : ""}`);
  return parts.length ? parts.join(" · ") : null;
}

/** An opaque idempotency key for one message draft. */
export function newClientKey(): string {
  return crypto.randomUUID();
}
