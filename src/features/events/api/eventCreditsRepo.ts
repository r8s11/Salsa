import { supabase } from "../../../lib/supabase";

/** The lineup roles a credit can carry. */
export const CREDIT_ROLES = [
  "organizer",
  "dj",
  "instructor",
  "musician",
  "dance_performer",
] as const;
export type CreditRole = (typeof CREDIT_ROLES)[number];

export const CREDIT_ROLE_LABELS: Record<CreditRole, string> = {
  organizer: "Organizer",
  dj: "DJ",
  instructor: "Instructor",
  musician: "Musician",
  dance_performer: "Dance performer",
};

export const CREDIT_LISTING_KINDS = ["dj", "instructor", "artist", "organizer"] as const;
export type CreditListingKind = (typeof CREDIT_LISTING_KINDS)[number];

/** One public credit. `kind`/`slug` are null for a name-only credit. */
export interface EventLineupCredit {
  role: CreditRole;
  name: string;
  kind: CreditListingKind | null;
  slug: string | null;
  accepted: boolean;
}

/** Public lineup of an approved event; anonymous callers allowed. */
export async function fetchEventLineup(eventId: string): Promise<EventLineupCredit[]> {
  const { data, error } = await supabase.rpc("public_event_lineup", { p_event_id: eventId });
  if (error) throw new Error(error.message);
  return (data ?? []) as EventLineupCredit[];
}

/** 'listed' publishes at once; 'invited' stays private until the listing accepts. */
export async function addEventCredit(
  eventId: string,
  role: CreditRole,
  listing: { kind: CreditListingKind; id: string } | null,
  displayName: string | null
): Promise<"listed" | "invited"> {
  const { data, error } = await supabase.rpc("event_credit_add", {
    p_event_id: eventId,
    p_role: role,
    p_listing_kind: listing?.kind ?? null,
    p_listing_id: listing?.id ?? null,
    p_display_name: displayName,
  });
  if (error) throw new Error(error.message);
  return data as "listed" | "invited";
}

export async function withdrawEventCredit(
  eventId: string,
  role: CreditRole,
  listing: { kind: CreditListingKind; id: string } | null,
  displayName: string | null
): Promise<void> {
  const { error } = await supabase.rpc("event_credit_withdraw", {
    p_event_id: eventId,
    p_role: role,
    p_listing_kind: listing?.kind ?? null,
    p_listing_id: listing?.id ?? null,
    p_display_name: displayName,
  });
  if (error) throw new Error(error.message);
}

export const eventCreditHref = (credit: Pick<EventLineupCredit, "kind" | "slug">) => {
  const paths: Record<CreditListingKind, string> = {
    dj: "/dj",
    instructor: "/i",
    artist: "/a",
    organizer: "/o",
  };
  return credit.kind && credit.slug ? `${paths[credit.kind]}/${credit.slug}` : null;
};

/** A private self-request for a lineup role, with its decision status. */
export interface MyCreditRequest {
  id: string;
  event_id: string;
  event_title: string;
  event_date: string;
  role: CreditRole;
  listing_kind: CreditListingKind | null;
  listing_id: string | null;
  status: "pending" | "approved" | "declined" | "withdrawn" | "removed";
  created_at: string;
}

/** A pending request as the poster or an editor sees it. */
export interface EventCreditRequest {
  id: string;
  role: CreditRole;
  listing_kind: CreditListingKind | null;
  listing_id: string | null;
  listing_name: string;
  listing_slug: string | null;
  requested_by: string;
  requester_name: string | null;
  note: string | null;
  created_at: string;
}

/**
 * Ask for a role on someone else's event for a listing you represent.
 * 'invited' means a poster invitation was waiting and the credit is now public.
 */
export async function requestEventCredit(
  eventId: string,
  role: CreditRole,
  listing: { kind: CreditListingKind; id: string } | null,
  note: string | null
): Promise<"requested" | "invited" | "already_listed" | "removed"> {
  const { data, error } = await supabase.rpc("event_credit_request", {
    p_event_id: eventId,
    p_role: role,
    p_listing_kind: listing?.kind ?? null,
    p_listing_id: listing?.id ?? null,
    p_note: note,
  });
  if (error) throw new Error(error.message);
  return data as "requested" | "invited" | "already_listed" | "removed";
}

export async function fetchMyCreditRequests(): Promise<MyCreditRequest[]> {
  const { data, error } = await supabase.rpc("my_event_credit_requests");
  if (error) throw new Error(error.message);
  return (data ?? []) as MyCreditRequest[];
}

export interface MyCreditInvite {
  event_id: string;
  event_title: string;
  event_date: string;
  role: CreditRole;
  listing_kind: CreditListingKind;
  listing_id: string;
  invited_at: string;
}

export async function fetchMyCreditInvites(): Promise<MyCreditInvite[]> {
  const { data, error } = await supabase.rpc("my_event_credit_invites");
  if (error) throw new Error(error.message);
  return (data ?? []) as MyCreditInvite[];
}

export async function acceptCreditInvite(
  eventId: string,
  listing: { kind: CreditListingKind; id: string }
): Promise<void> {
  const { error } = await supabase.rpc("event_credit_accept_invite", {
    p_event_id: eventId,
    p_listing_kind: listing.kind,
    p_listing_id: listing.id,
  });
  if (error) throw new Error(error.message);
}

export async function declineCreditInvite(
  eventId: string,
  listing: { kind: CreditListingKind; id: string }
): Promise<void> {
  const { error } = await supabase.rpc("event_credit_decline_invite", {
    p_event_id: eventId,
    p_listing_kind: listing.kind,
    p_listing_id: listing.id,
  });
  if (error) throw new Error(error.message);
}

export async function removeMyEventCredit(
  eventId: string,
  listing: { kind: CreditListingKind; id: string }
): Promise<void> {
  const { error } = await supabase.rpc("event_credit_remove_self", {
    p_event_id: eventId,
    p_listing_kind: listing.kind,
    p_listing_id: listing.id,
  });
  if (error) throw new Error(error.message);
}

export async function withdrawCreditRequest(requestId: string): Promise<void> {
  const { error } = await supabase.rpc("event_credit_request_withdraw", { p_request_id: requestId });
  if (error) throw new Error(error.message);
}

export async function fetchEventCreditRequests(eventId: string): Promise<EventCreditRequest[]> {
  const { data, error } = await supabase.rpc("event_credit_requests_for_event", { p_event_id: eventId });
  if (error) throw new Error(error.message);
  return (data ?? []) as EventCreditRequest[];
}

export async function decideCreditRequest(
  requestId: string,
  approve: boolean
): Promise<"approved" | "declined" | "blocked" | "already_decided"> {
  const { data, error } = await supabase.rpc("event_credit_request_decide", {
    p_request_id: requestId,
    p_approve: approve,
  });
  if (error) throw new Error(error.message);
  return data as "approved" | "declined" | "blocked" | "already_decided";
}
