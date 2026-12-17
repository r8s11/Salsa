import { supabase } from "../../../lib/supabase";
import type {
  AdminEntityClaim,
  SchoolRelationship,
  SchoolRelationshipRole,
  SchoolRelationshipSide,
  BookingInbox,
  BookingInquiryStatus,
  ClaimRelationship,
  ClaimStatus,
  DjStats,
  EntityClaim,
  EntityMemberRole,
  EntityMembership,
  MemberConnection,
  MemberConnectionKind,
  EntityWorkspace,
  ManagedKind,
  SeriesTeamMember,
  SeriesWorkspace,
  WorkspaceRole,
  InstructorTeachingManage,
  InstructorProfileManage,
  InstructorMediaManage,
  ProfileGalleryPhoto,
  ProfileVideo,
  ProfileSocialNetwork,
  ManagedInstructorProfile,
  ProfileBasicsInput,
  ProfileEntry,
  ProfileSelectionsInput,
  TeachingOfferInput,
  OfferingType,
  PricePlanInput,
  PrivateOfferInput,
  ProfilePatch,
  PublicSchoolOfferings,
  ClassChangeFields,
  PublicSchoolClass,
  SchoolClassChange,
  ResidencyInput,
  SchoolClassInput,
  WorkspaceMember,
  WorkspaceResidency,
} from "../model";
import type { TopFriend } from "../../entities/model";
import type { TeachingIntake, TeachingWindow } from "../../entities/model/teaching";
import type { InstructorOwnerStats } from "../../../shared/analytics/instructorStats";

/** The database refused the caller (42501): not a member, or the role is too low. */
export class WorkspaceAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceAccessError";
  }
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.code === "42501") throw new WorkspaceAccessError(error.message);
    throw new Error(error.message);
  }
  return data as T;
}

export function fetchMyEntityMemberships(): Promise<EntityMembership[]> {
  return call<EntityMembership[]>("my_entity_memberships");
}

/** The caller's own public connections, kind and id only. */
export function fetchMyMemberConnections(): Promise<MemberConnection[]> {
  return call<MemberConnection[]>("my_member_connections");
}

/**
 * Connects or disconnects one listing on the public member page and returns
 * the resulting state. The RPC checks the caller's active owner/manager
 * membership: 42501 refuses, 22023 rejects an unknown kind or a null state.
 */
export function setMemberConnection(
  kind: MemberConnectionKind,
  id: string,
  connected: boolean
): Promise<boolean> {
  return call<boolean>("member_connection_set", { p_kind: kind, p_id: id, p_connected: connected });
}

export function fetchEntityWorkspace(kind: ManagedKind, id: string): Promise<EntityWorkspace> {
  return call<EntityWorkspace>("entity_workspace", { p_kind: kind, p_id: id });
}

export function fetchSeriesTeam(id: string): Promise<{ role: WorkspaceRole; series: SeriesWorkspace; members: SeriesTeamMember[] }> {
  return call("series_team", { p_series_id: id });
}

export function saveSeriesMember(id: string, principalKind: "user" | "entity", principalId: string, role: EntityMemberRole, remove = false): Promise<string> {
  return call("series_member_save", { p_series_id: id, p_principal_kind: principalKind, p_principal_id: principalId, p_role: role, p_remove: remove });
}

export function addSeriesMemberByEmail(id: string, email: string, role: EntityMemberRole): Promise<string> {
  return call("series_member_add_user", { p_series_id: id, p_email: email, p_role: role });
}

export function saveEntityProfile<K extends ManagedKind>(kind: K, id: string, patch: ProfilePatch[K]): Promise<void> {
  return call<void>("entity_profile_save", { p_kind: kind, p_id: id, p_payload: patch });
}

/** DJ pages and venues by name, plus the DJ's public followers; an empty query lists followers only. */
export function searchDjTopFriends(djId: string, query: string): Promise<Omit<TopFriend, "position">[]> {
  return call<Omit<TopFriend, "position">[]>("dj_top_friend_search", { p_dj_id: djId, p_query: query });
}

export function fetchDjResidencies(djId: string): Promise<WorkspaceResidency[]> {
  return call<WorkspaceResidency[]>("dj_workspace_residencies", { p_dj_id: djId });
}

/** Replaces the list; rows keep their id, and any owner change clears verification. */
export function saveDjResidencies(djId: string, items: ResidencyInput[]): Promise<WorkspaceResidency[]> {
  return call<WorkspaceResidency[]>("dj_residencies_save", { p_dj_id: djId, p_items: items });
}

export function reviewDjResidency(residencyId: string, verified: boolean, note: string | null): Promise<void> {
  return call<void>("admin_dj_residency_review", { p_id: residencyId, p_verified: verified, p_note: note });
}

export function fetchDjBookingInbox(djId: string): Promise<BookingInbox> {
  return call<BookingInbox>("dj_booking_inbox", { p_dj_id: djId });
}

export function saveDjBookingSettings(djId: string, enabled: boolean): Promise<void> {
  return call<void>("dj_booking_settings_save", { p_dj_id: djId, p_enabled: enabled });
}

export function updateDjBookingInquiry(inquiryId: string, status: BookingInquiryStatus | null, remove = false): Promise<void> {
  return call<void>("dj_booking_inquiry_update", { p_id: inquiryId, p_status: status, p_delete: remove });
}

export type DjGuestbookQueue = {
  enabled: boolean;
  requires_approval: boolean;
  items: { id: string; body: string; status: "pending" | "visible" | "hidden"; author_name: string | null; author_username: string | null }[];
};

export function fetchDjGuestbookQueue(djId: string): Promise<DjGuestbookQueue> {
  return call("dj_guestbook_queue", { p_dj_id: djId });
}

export function saveDjGuestbookSettings(djId: string, enabled: boolean, requiresApproval: boolean): Promise<void> {
  return call("dj_guestbook_settings_save", { p_dj_id: djId, p_enabled: enabled, p_requires_approval: requiresApproval });
}

export function moderateDjGuestbook(commentId: string, action: "approve" | "hide" | "delete"): Promise<void> {
  return call("dj_guestbook_moderate", { p_comment_id: commentId, p_action: action });
}

/** Owner-only engagement totals; the RPC refuses anyone but the verified owner. */
export function fetchDjStats(djId: string): Promise<DjStats> {
  return call<DjStats>("dj_stats", { p_dj_id: djId });
}

/** The verified instructor owner reads only their own instructor aggregates. */
export function fetchInstructorOwnerStats(instructorId: string): Promise<InstructorOwnerStats> {
  return call<InstructorOwnerStats>("instructor_owner_stats", { p_instructor_id: instructorId });
}

type OfferingInput = { class: SchoolClassInput; private: PrivateOfferInput; plan: PricePlanInput };

/** Creates when `offeringId` is null; returns the saved offering's id. */
export function saveSchoolOffering<T extends OfferingType>(
  schoolId: string,
  type: T,
  offeringId: string | null,
  input: OfferingInput[T],
): Promise<string> {
  return call<string>("school_offering_save", { p_school_id: schoolId, p_type: type, p_id: offeringId, p_payload: input });
}

export function deleteSchoolOffering(schoolId: string, type: OfferingType, offeringId: string): Promise<void> {
  return call<void>("school_offering_delete", { p_school_id: schoolId, p_type: type, p_id: offeringId });
}

/** Changes one local date (`occurrence`) or that date onward (`future`) of a weekly class. */
export function saveSchoolClassChange(
  schoolId: string,
  seriesId: string,
  localDate: string,
  scope: SchoolClassChange["scope"],
  changes: ClassChangeFields,
): Promise<void> {
  return call<void>("school_class_change_save", {
    p_school_id: schoolId,
    p_series_id: seriesId,
    p_local_date: localDate,
    p_scope: scope,
    p_changes: changes,
  });
}

/** Removes one stored change, for example to restore a cancelled date. */
export function clearSchoolClassChange(
  schoolId: string,
  seriesId: string,
  localDate: string,
  scope: SchoolClassChange["scope"],
): Promise<void> {
  return call<void>("school_class_change_clear", {
    p_school_id: schoolId,
    p_series_id: seriesId,
    p_local_date: localDate,
    p_scope: scope,
  });
}

export function fetchPublicSchoolOfferings(slug: string): Promise<PublicSchoolOfferings | null> {
  return call<PublicSchoolOfferings | null>("public_school_offerings", { p_slug: slug });
}

/** A city's active weekly school classes; the calendar expands each into dated occurrences. */
export function fetchPublicSchoolClasses(city: string): Promise<PublicSchoolClass[]> {
  return call<PublicSchoolClass[]>("public_school_classes", { p_city: city });
}

/** Adds an existing account by email; the RPC refuses unknown emails. */
export function addEntityMember(kind: ManagedKind, id: string, email: string, role: EntityMemberRole): Promise<string> {
  return call<string>("entity_member_add", { p_kind: kind, p_id: id, p_email: email, p_role: role });
}

export function updateEntityMember(kind: ManagedKind, id: string, userId: string, role: EntityMemberRole): Promise<void> {
  return call<void>("entity_member_update", { p_kind: kind, p_id: id, p_user_id: userId, p_role: role, p_remove: false });
}

export function removeEntityMember(kind: ManagedKind, id: string, member: Pick<WorkspaceMember, "user_id" | "member_role"> & {reason?: string}): Promise<void> {
  if (kind === "dj" && member.member_role === "owner") {
    return call<void>("admin_revoke_dj_owner", {p_id: id, p_user_id: member.user_id, p_reason: member.reason});
  }
  return call<void>("entity_member_update", {
    p_kind: kind,
    p_id: id,
    p_user_id: member.user_id,
    p_role: member.member_role,
    p_remove: true,
  });
}

export function submitEntityClaim(kind: ManagedKind, id: string, relationship: ClaimRelationship, message: string): Promise<string> {
  return call<string>("entity_claim_submit", { p_kind: kind, p_id: id, p_relationship: relationship, p_message: message });
}

export function fetchMyEntityClaims(): Promise<EntityClaim[]> {
  return call<EntityClaim[]>("my_entity_claims");
}

/** Whether the listing has an approved owner; owned listings take no new claims. */
export function fetchEntityHasOwner(kind: ManagedKind, id: string): Promise<boolean> {
  return call<boolean>("entity_has_owner", { p_kind: kind, p_id: id });
}

/** `null` lists every claim regardless of status. */
export function fetchAdminEntityClaims(status: ClaimStatus | null): Promise<AdminEntityClaim[]> {
  return call<AdminEntityClaim[]>("admin_entity_claims", { p_status: status });
}

export function fetchPendingEntityClaimCount(): Promise<number> {
  return call<number>("admin_pending_entity_claim_count");
}

export function reviewEntityClaim(claimId: string, approve: boolean, note: string | null): Promise<{ member_role: EntityMemberRole | null }> {
  return call<{ member_role: EntityMemberRole | null }>("admin_review_entity_claim", {
    p_claim_id: claimId,
    p_approve: approve,
    p_note: note,
  });
}

export function fetchAdminEntityMembers(kind: ManagedKind, id: string): Promise<WorkspaceMember[]> {
  return call<WorkspaceMember[]>("admin_entity_members", { p_kind: kind, p_id: id });
}

export function fetchInstructorTeaching(instructorId: string): Promise<InstructorTeachingManage> {
  return call<InstructorTeachingManage>("instructor_teaching_manage", { p_instructor_id: instructorId });
}

/** Creates when `offerId` is null; returns the offer id. */
export function saveInstructorOffer(instructorId: string, offerId: string | null, input: TeachingOfferInput): Promise<string> {
  return call<string>("instructor_offer_save", { p_instructor_id: instructorId, p_offer_id: offerId, p_payload: input });
}

export function deleteInstructorOffer(instructorId: string, offerId: string): Promise<void> {
  return call<void>("instructor_offer_delete", { p_instructor_id: instructorId, p_offer_id: offerId });
}

/** Replaces the whole week; an end at or before the start crosses midnight. */
export function saveInstructorHours(instructorId: string, timeZone: string | null, windows: TeachingWindow[]): Promise<TeachingWindow[]> {
  return call<TeachingWindow[]>("instructor_hours_save", { p_instructor_id: instructorId, p_time_zone: timeZone, p_windows: windows });
}

/** Only the verified instructor opens intake; returns what students now see. */
export function setInstructorIntake(instructorId: string, intake: TeachingIntake): Promise<TeachingIntake> {
  return call<TeachingIntake>("instructor_intake_set", { p_instructor_id: instructorId, p_intake: intake });
}
/** Publish or clear a bounded announcement to saved followers; owner or manager only. */
export function saveInstructorAnnouncement(instructorId: string, announcement: string | null): Promise<void> {
  return call<void>("instructor_announcement_save", { p_instructor_id: instructorId, p_announcement: announcement });
}

/** The professional profile and its pick lists; owners and managers only. */
export function fetchInstructorProfileManage(instructorId: string): Promise<InstructorProfileManage> {
  return call<InstructorProfileManage>("instructor_profile_manage", { p_instructor_id: instructorId });
}

/** Replaces the basics group; null clears a field. Returns the saved profile. */
export function saveInstructorProfileBasics(instructorId: string, input: ProfileBasicsInput): Promise<ManagedInstructorProfile> {
  return call<ManagedInstructorProfile>("instructor_profile_basics_save", { p_instructor_id: instructorId, p_payload: input });
}

/** Changes only the keys present, all or nothing. Returns the saved profile. */
export function saveInstructorProfileSelections(instructorId: string, input: ProfileSelectionsInput): Promise<ManagedInstructorProfile> {
  return call<ManagedInstructorProfile>("instructor_profile_selections_save", { p_instructor_id: instructorId, p_payload: input });
}

/** Replaces the ordered training and certification list. Returns the saved profile. */
export function saveInstructorProfileTraining(instructorId: string, entries: ProfileEntry[]): Promise<ManagedInstructorProfile> {
  return call<ManagedInstructorProfile>("instructor_profile_training_save", { p_instructor_id: instructorId, p_entries: entries });
}

/** The media groups and the current photo/cover; owners and managers only. */
export function fetchInstructorMedia(instructorId: string): Promise<InstructorMediaManage> {
  return call<InstructorMediaManage>("instructor_media_manage", { p_instructor_id: instructorId });
}

/** Replaces the gallery order and alt text. */
export function saveInstructorGallery(instructorId: string, photos: ProfileGalleryPhoto[]): Promise<ProfileGalleryPhoto[]> {
  return call<ProfileGalleryPhoto[]>("instructor_gallery_save", { p_instructor_id: instructorId, p_photos: photos });
}

/** Replaces the ordered instructional video list. */
export function saveInstructorVideos(instructorId: string, videos: ProfileVideo[]): Promise<ProfileVideo[]> {
  return call<ProfileVideo[]>("instructor_videos_save", { p_instructor_id: instructorId, p_videos: videos });
}

/** One desk's roster: the same rows read from the school or the instructor side. */
export function fetchSchoolRelationships(
  side: SchoolRelationshipSide,
  listingId: string
): Promise<SchoolRelationship[]> {
  const fn =
    side === "school"
      ? "school_instructor_relationship_list_for_school"
      : "school_instructor_relationship_list_for_instructor";
  return call<SchoolRelationship[]>(fn, side === "school" ? { p_school_id: listingId } : { p_instructor_id: listingId });
}

/** The instructor side asks; only the school can approve it. */
export function requestSchoolRelationship(
  schoolId: string,
  instructorId: string,
  revision: number,
  roles: SchoolRelationshipRole[]
): Promise<SchoolRelationship> {
  return call<SchoolRelationship>("school_instructor_relationship_request", {
    p_school_id: schoolId,
    p_instructor_id: instructorId,
    p_revision: revision,
    p_roles: roles,
  });
}

/** The school side offers; only the instructor can approve it. */
export function inviteSchoolRelationship(
  schoolId: string,
  instructorId: string,
  revision: number,
  roles: SchoolRelationshipRole[]
): Promise<SchoolRelationship> {
  return call<SchoolRelationship>("school_instructor_relationship_invite", {
    p_school_id: schoolId,
    p_instructor_id: instructorId,
    p_revision: revision,
    p_roles: roles,
  });
}

function decideSchoolRelationship(
  fn: string,
  schoolId: string,
  instructorId: string,
  side: SchoolRelationshipSide,
  revision: number
): Promise<SchoolRelationship> {
  return call<SchoolRelationship>(fn, {
    p_school_id: schoolId,
    p_instructor_id: instructorId,
    p_side: side,
    p_revision: revision,
  });
}

export function approveSchoolRelationship(
  schoolId: string,
  instructorId: string,
  side: SchoolRelationshipSide,
  revision: number
): Promise<SchoolRelationship> {
  return decideSchoolRelationship("school_instructor_relationship_approve", schoolId, instructorId, side, revision);
}

export function declineSchoolRelationship(
  schoolId: string,
  instructorId: string,
  side: SchoolRelationshipSide,
  revision: number
): Promise<SchoolRelationship> {
  return decideSchoolRelationship("school_instructor_relationship_decline", schoolId, instructorId, side, revision);
}

export function withdrawSchoolRelationship(
  schoolId: string,
  instructorId: string,
  side: SchoolRelationshipSide,
  revision: number
): Promise<SchoolRelationship> {
  return decideSchoolRelationship("school_instructor_relationship_withdraw", schoolId, instructorId, side, revision);
}

export function endSchoolRelationship(
  schoolId: string,
  instructorId: string,
  side: SchoolRelationshipSide,
  revision: number
): Promise<SchoolRelationship> {
  return decideSchoolRelationship("school_instructor_relationship_end", schoolId, instructorId, side, revision);
}

/** Replaces the social link map; the server canonicalises or refuses each value. */
export function saveInstructorLinks(instructorId: string, links: Partial<Record<ProfileSocialNetwork, string>>): Promise<Partial<Record<ProfileSocialNetwork, string>>> {
  return call<Partial<Record<ProfileSocialNetwork, string>>>("instructor_links_save", { p_instructor_id: instructorId, p_links: links });
}
