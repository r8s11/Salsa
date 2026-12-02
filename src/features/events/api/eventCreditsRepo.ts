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
