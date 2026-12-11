import { supabase } from "../../../lib/supabase";
import { hasPrivacySignal } from "../../../shared/analytics/privacySignal";
import {
  type DjFollowersPage,
  type DjFollowState,
  type DjGuestbookPage,
  type DjGuestbookPostResult,
  type DjDirectoryPage,
  type DjPerformancePage,
  type EntityDetail,
  type PublicEntityKind,
  type PublicEntityRef,
  type PublicEventEntities,
  type VenueResidentDj,
} from "../model";
import { hasTeachingCriteria, type PublicTeaching, type TeachingCriteria } from "../model/teaching";
import type { PublicEducationalEvents } from "../model/educational";
import type { PublicInstructorProfile } from "../model/professionalProfile";
import type { InstructorTrustLabels } from "../model/trustLabels";
import type { EntityRosterKind, InstructorSchoolOffer } from "../model/schoolOffers";
import { metroTimeZone } from "../../../shared/utils/timezone";

export type EntityDirectoryParams = {
  kind?: PublicEntityKind;
  query?: string;
  city?: string;
  borough?: string;
  limit?: number;
  offset?: number;
  teaching?: TeachingCriteria;
};

function safePageSize(value: number | undefined): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(50, Math.max(1, Math.trunc(value ?? 50)));
}

function safeOffset(value: number | undefined): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value ?? 0));
}

export async function fetchEntityDetail(kind: PublicEntityKind, slug: string): Promise<EntityDetail | null> {
  // Slugs are stored lowercase, so a differently cased path reaches the same
  // record and its canonical URL stays the one the sitemap lists.
  const { data, error } = await supabase.rpc("public_entity_detail", {
    p_kind: kind,
    p_slug: slug.toLowerCase(),
  });
  if (error) throw new Error(error.message);
  return data as EntityDetail | null;
}

/** Offers, usual hours and intake on /i/:slug. Null when the listing is not public. */
export async function fetchInstructorTeaching(slug: string): Promise<PublicTeaching | null> {
  const { data, error } = await supabase.rpc("public_instructor_teaching", { p_slug: slug });
  if (error) throw new Error(error.message);
  return (data as PublicTeaching | null) ?? null;
}

/**
 * The approved classes, workshops and past teaching of one instructor listing.
 * A withdrawn credit is absent here, so the profile drops it on the next read.
 */
export async function fetchEducationalEvents(instructorId: string): Promise<PublicEducationalEvents> {
  const { data, error } = await supabase.rpc("public_educational_events", { p_instructor_id: instructorId });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as PublicEducationalEvents) : [];
}

/**
 * The three trust labels for up to 60 public instructor slugs. Each label comes
 * from its own source: an approved owner, a confirmed current appointment and
 * the instructor's stated training. An unlisted slug is simply absent.
 */
export async function fetchInstructorTrustLabels(slugs: string[]): Promise<InstructorTrustLabels[]> {
  const wanted = [...new Set(slugs.filter(Boolean))].sort();
  const rows: InstructorTrustLabels[] = [];
  for (let index = 0; index < wanted.length; index += 60) {
    const { data, error } = await supabase.rpc("instructor_trust_labels", { p_slugs: wanted.slice(index, index + 60) });
    if (error) throw new Error(error.message);
    if (!Array.isArray(data)) continue;
    for (const row of data as Partial<InstructorTrustLabels>[]) {
      if (typeof row?.slug !== "string") continue;
      rows.push({ slug: row.slug, control: row.control ?? null, affiliation: row.affiliation ?? null, credential: row.credential ?? null });
    }
  }
  return rows;
}

/**
 * Confirmed current appointments, read from one side of the roster. A pending,
 * declined or ended link and a founder, guest or former role are absent. Null
 * when the listing is not public.
 */
export async function fetchEntityRoster(kind: EntityRosterKind, slug: string): Promise<PublicEntityRef[]> {
  const { data, error } = await supabase.rpc("entity_roster", { p_kind: kind, p_slug: slug });
  if (error) throw new Error(error.message);
  const items = (data as { items?: PublicEntityRef[] } | null)?.items;
  return Array.isArray(items) ? items : [];
}

/** School-owned classes and private offers that name this instructor by id. */
export async function fetchInstructorSchoolOffers(slug: string): Promise<InstructorSchoolOffer[]> {
  const { data, error } = await supabase.rpc("instructor_school_offers", { p_slug: slug });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as InstructorSchoolOffer[]) : [];
}

/** Structured professional profile on /i/:slug. Null when the listing is not public. */
export async function fetchInstructorProfile(slug: string): Promise<PublicInstructorProfile | null> {
  const { data, error } = await supabase.rpc("public_instructor_profile", { p_slug: slug });
  if (error) throw new Error(error.message);
  return (data as PublicInstructorProfile | null) ?? null;
}

export async function fetchEntityDirectory(params: EntityDirectoryParams): Promise<PublicEntityRef[]> {
  if (params.kind === "instructor" && hasTeachingCriteria(params.teaching)) {
    const teaching = params.teaching ?? {};
    const { data, error } = await supabase.rpc("public_instructor_search", {
      p_query: params.query?.trim() || null,
      p_city: params.city || null,
      p_service: teaching.service ?? null,
      p_style: teaching.style ?? null,
      p_level: teaching.level ?? null,
      p_audience: teaching.audience ?? null,
      p_delivery: teaching.delivery ?? null,
      p_accepting: teaching.accepting ?? false,
      p_date: teaching.date ?? null,
      p_time: teaching.date ? teaching.time ?? null : null,
      // A time is read in the searched metro's zone, never the device's offset.
      p_zone: metroTimeZone(params.city) ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      p_school: teaching.school ?? null,
      p_specialty: teaching.specialty ?? null,
      p_language: teaching.language ?? null,
      p_limit: safePageSize(params.limit),
      p_offset: safeOffset(params.offset),
    });
    if (error) throw new Error(error.message);
    return (data as PublicEntityRef[] | null) ?? [];
  }
  if (params.kind === "school" && params.borough) {
    // The public school projection explicitly separates metro and physical borough.
    // Query the read-only allowlisted view instead of filtering a paginated cross-kind RPC client-side.
    let query = supabase
      .from("public_schools")
      .select("kind,id,name,slug,description,image_url,city,state_region,country,address,website,instagram,metro_slug,borough")
      .eq("metro_slug", params.city || "new-york-city")
      .eq("borough", params.borough)
      .order("name")
      .range(safeOffset(params.offset), safeOffset(params.offset) + safePageSize(params.limit) - 1);
    if (params.query?.trim()) {
      const nameSearch = params.query.trim().replace(/[%_]/g, "");
      if (nameSearch) query = query.ilike("name", `%${nameSearch}%`);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data as PublicEntityRef[] | null) ?? [];
  }
  const { data, error } = await supabase.rpc("public_entity_directory", {
    p_kind: params.kind ?? null,
    p_query: params.query?.trim() ?? "",
    p_city: params.city || null,
    p_limit: safePageSize(params.limit),
    p_offset: safeOffset(params.offset),
  });
  if (error) throw new Error(error.message);
  return (data as PublicEntityRef[] | null) ?? [];
}

/** The given metro slugs that list at least one entity of this kind, in one request. */
export async function fetchDirectoryMetros(kind: PublicEntityKind, cities: string[]): Promise<Set<string>> {
  const { data, error } = await supabase.rpc("public_entity_directory_metros", { p_kind: kind, p_cities: cities });
  if (error) throw new Error(error.message);
  return new Set((data as string[] | null) ?? []);
}

export async function fetchEventEntities(eventId: string): Promise<PublicEventEntities | null> {
  const { data, error } = await supabase.rpc("public_event_entities", { p_event_id: eventId });
  if (error) throw new Error(error.message);
  return data as PublicEventEntities | null;
}

export async function fetchDjPerformances(slug: string, scope: "upcoming" | "past", limit: number, offset: number): Promise<DjPerformancePage | null> {
  const { data, error } = await supabase.rpc("public_dj_performances", { p_slug: slug, p_scope: scope, p_limit: limit, p_offset: offset });
  if (error) throw new Error(error.message);
  return data as DjPerformancePage | null;
}

export type DjDirectoryParams = {
  query: string;
  metro: string;
  borough: string;
  genre: string;
  upcoming: boolean;
  claimed: "" | "claimed" | "unclaimed";
};

export async function fetchDjDirectory(params: DjDirectoryParams, limit: number, offset: number): Promise<DjDirectoryPage> {
  const { data, error } = await supabase.rpc("public_dj_directory", {
    p_query: params.query.trim().slice(0, 100),
    p_metro: params.metro || null,
    p_borough: params.metro === "new-york-city" && params.borough ? params.borough : null,
    p_genre: params.genre || null,
    p_upcoming: params.upcoming,
    p_claimed: params.claimed === "" ? null : params.claimed === "claimed",
    p_limit: safePageSize(limit),
    p_offset: safeOffset(offset),
  });
  if (error) throw new Error(error.message);
  return data as DjDirectoryPage;
}

export async function fetchVenueResidentDjs(slug: string): Promise<VenueResidentDj[]> {
  const { data, error } = await supabase.rpc("public_venue_resident_djs", { p_slug: slug });
  if (error) throw new Error(error.message);
  return (data as VenueResidentDj[] | null) ?? [];
}

export type ProfileLinkRequest = {
  id: string;
  artist_id: string;
  artist_name: string;
  artist_slug: string;
  dj_id: string;
  dj_name: string;
  dj_slug: string;
  requesting_side: "artist" | "dj";
  status: "pending";
  created_at: string;
};

export async function fetchMyProfileLinkRequests(): Promise<ProfileLinkRequest[]> {
  const { data, error } = await supabase.rpc("my_artist_dj_link_requests");
  if (error) throw new Error(error.message);
  return (data as ProfileLinkRequest[] | null) ?? [];
}

export async function requestArtistDjLink(artistId: string, djId: string): Promise<"linked" | "requested"> {
  const { data, error } = await supabase.rpc("artist_dj_link_request", {
    p_artist_id: artistId,
    p_dj_id: djId,
  });
  if (error) throw new Error(error.message);
  return data as "linked" | "requested";
}

export async function decideArtistDjLink(requestId: string, approve: boolean): Promise<"approved" | "declined" | "already_decided"> {
  const { data, error } = await supabase.rpc("artist_dj_link_decide", {
    p_request_id: requestId,
    p_approve: approve,
  });
  if (error) throw new Error(error.message);
  return data as "approved" | "declined" | "already_decided";
}

export async function unlinkArtistDjProfiles(artistId: string, djId: string): Promise<void> {
  const { error } = await supabase.rpc("artist_dj_link_unlink", {
    p_artist_id: artistId,
    p_dj_id: djId,
  });
  if (error) throw new Error(error.message);
}

export async function fetchDjFollowers(slug: string, limit: number, offset: number): Promise<DjFollowersPage | null> {
  const { data, error } = await supabase.rpc("public_dj_followers", { p_slug: slug, p_limit: limit, p_offset: offset });
  if (error) throw new Error(error.message);
  return data as DjFollowersPage | null;
}

/** Signed-in only: the RPC is granted to authenticated, not anon. */
export async function fetchMyDjFollowState(djId: string): Promise<DjFollowState | null> {
  const { data, error } = await supabase.rpc("my_dj_follow_state", { p_dj_id: djId });
  if (error) throw new Error(error.message);
  return data as DjFollowState | null;
}

export async function setDjFollow(djId: string, follow: boolean): Promise<void> {
  const { error } = await supabase.rpc(follow ? "dj_follow" : "dj_unfollow", { p_dj_id: djId });
  if (error) throw new Error(error.message);
}

/** The member-side "Block" is a mute: it hides this DJ's notifications and guestbook from them. */
export async function setDjMute(djId: string, muted: boolean): Promise<void> {
  const { error } = await supabase.rpc(muted ? "member_mute_dj" : "member_unmute_dj", { p_dj_id: djId });
  if (error) throw new Error(error.message);
}

export async function fetchDjGuestbook(slug: string, limit: number, offset: number): Promise<DjGuestbookPage | null> {
  const { data, error } = await supabase.rpc("public_dj_guestbook", { p_slug: slug, p_limit: limit, p_offset: offset });
  if (error) throw new Error(error.message);
  return data as DjGuestbookPage | null;
}

export async function postDjGuestbookComment(djId: string, body: string): Promise<DjGuestbookPostResult> {
  const { data, error } = await supabase.rpc("dj_guestbook_post", { p_dj_id: djId, p_body: body });
  if (error) throw new Error(error.message);
  return data as DjGuestbookPostResult;
}

export async function deleteOwnDjGuestbookComment(commentId: string): Promise<void> {
  const { error } = await supabase.rpc("dj_guestbook_delete_own", { p_comment_id: commentId });
  if (error) throw new Error(error.message);
}

let djClientId: string | undefined;

export async function trackDj(slug: string, metric: "visit" | "music_play" | "share" | "event_click"): Promise<void> {
  try {
    if (hasPrivacySignal()) return;
    if (!djClientId) {
      const key = "salsa.dj-visitor";
      djClientId = crypto.randomUUID();
      try {
        const saved = localStorage.getItem(key);
        if (saved && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(saved)) djClientId = saved;
        else localStorage.setItem(key, djClientId);
      } catch {
        // Keep the ID in memory if storage is disabled.
      }
    }
    await supabase.rpc("dj_track", { p_slug: slug, p_metric: metric, p_client_id: djClientId });
  } catch {
    // Metrics must not interfere with the action.
  }
}

/** The public visit tally; null for a hidden or inactive listing, or a failed read. */
export async function fetchDjVisitCount(slug: string): Promise<number | null> {
  const { data, error } = await supabase.rpc("dj_visit_count", { p_slug: slug });
  if (error || data === null || data === undefined) return null;
  return Number(data);
}
