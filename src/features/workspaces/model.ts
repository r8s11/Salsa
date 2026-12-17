/**
 * Entity workspaces: the listings (schools, venues, instructors, DJs) a signed-in
 * person manages, and the school offerings they keep current. Mirrors
 * supabase/migrations/20261008000000_entity_workspaces.sql — the RPCs there
 * are the source of truth for every permission named here.
 */

import type { TopFriendKind } from "../entities/model";
import type { DjPresentation } from "../entities/model/dj/djAppearance";
import type {
  PriceUnit,
  TeachingAudience,
  TeachingDelivery,
  TeachingIntake,
  TeachingLevel,
  TeachingOffer,
  TeachingService,
  TeachingWindow,
} from "../entities/model/teaching";

export type ManagedKind = "school" | "venue" | "instructor" | "dj";
export const MANAGED_KINDS: readonly ManagedKind[] = ["school", "venue", "instructor", "dj"];
/** A series joins the membership list without the entity_members workspace paths. */
export type MembershipKind = ManagedKind | "series";
export const SERIES_WORKSPACE_SEGMENT = "series";
/** The workspace URL of any membership row; series have their own segment. */
export function membershipWorkspacePath(kind: MembershipKind, id: string, section?: WorkspaceSection): string {
  const base = kind === "series" ? `/host/${SERIES_WORKSPACE_SEGMENT}/${id}` : workspacePath(kind, id);
  return section ? `${base}/${section}` : base;
}

export type EntityMemberRole = "owner" | "manager" | "editor";
/** The caller's standing on one listing; platform admins act as owner everywhere. */
export type WorkspaceRole = EntityMemberRole | "admin";

/** People-facing name of each kind. Instructors are "Artists" in the product. */
export const MANAGED_KIND_LABELS: Record<ManagedKind, string> = {
  school: "School",
  venue: "Venue",
  instructor: "Artist",
  dj: "DJ",
};

export const MEMBER_ROLE_LABELS: Record<EntityMemberRole, string> = {
  owner: "Owner",
  manager: "Manager",
  editor: "Editor",
};

/** URL segment under /host for each kind's workspace. */
export const WORKSPACE_SEGMENTS: Record<ManagedKind, string> = {
  school: "schools",
  venue: "venues",
  instructor: "instructors",
  dj: "djs",
};

export type WorkspaceSection = "timetable" | "privates" | "prices" | "roster" | "schools" | "profile" | "professional" | "requests" | "team" | "events" | "residencies" | "bookings" | "guestbook" | "stats" | "inquiries";

/** A DJ residency as its owner edits it; `verified` is set only by an administrator. */
export type WorkspaceResidency = {
  id: string;
  venue_id: string;
  venue_name: string;
  venue_slug: string;
  venue_city: string | null;
  venue_active: boolean;
  status: "ongoing" | "former";
  schedule_note: string | null;
  verified: boolean;
  verified_at: string | null;
};

export type ResidencyInput = { id?: string; venue_id: string; status: "ongoing" | "former"; schedule_note: string | null };

export type BookingInquiryStatus = "new" | "replied" | "archived";

/** A private booking inquiry, visible to the DJ's verified owner only. */
export type BookingInquiry = {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  event_date: string;
  event_location: string;
  event_type: string;
  message: string;
  status: BookingInquiryStatus;
  delivery: "pending" | "sent" | "failed";
  created_at: string;
};

export type BookingInbox = { enabled: boolean; items: BookingInquiry[] };

/** One window's engagement totals from dj_metric_daily; zeros are real zeros. */
export type DjMetricTotals = { visit: number; music_play: number; share: number; event_click: number };

/** The owner's Stats page read. `tracking_since` is null until the first metric is recorded. */
export type DjStats = {
  tracking_since: string | null;
  days_7: DjMetricTotals;
  days_30: DjMetricTotals;
  followers: number;
  inquiries: number;
};

/** `/host/schools/:id`, `/host/schools/:id/timetable`, … */
export function workspacePath(kind: ManagedKind, id: string, section?: WorkspaceSection): string {
  const base = `/host/${WORKSPACE_SEGMENTS[kind]}/${id}`;
  return section ? `${base}/${section}` : base;
}

/** Public listing route shared by claimant and reviewer surfaces. */
export function publicEntityPath(kind: ManagedKind, slug: string): string {
  const segment = { school: "s", venue: "v", instructor: "i", dj: "dj" }[kind];
  return `/${segment}/${slug}`;
}

/**
 * Where a listing's posting entry starts. Owners and managers of an artist
 * listing get its own composer; every other role starts on the flyer-first
 * page, which files a reviewed suggestion rather than an event they own.
 */
export function postingPath(kind: ManagedKind, id: string, slug: string, role: WorkspaceRole): string {
  if (kind === "instructor" && (role === "owner" || role === "manager")) {
    return `${workspacePath("instructor", id, "events")}/new`;
  }
  const query = kind === "dj"
    ? `?dj=${encodeURIComponent(slug)}&djId=${encodeURIComponent(id)}`
    : `?${kind}=${encodeURIComponent(slug)}`;
  return `/submit${query}`;
}

/**
 * owner/manager (and admins) edit the public profile. Every role, editors
 * included, may edit school offerings — editors exist for front-desk upkeep.
 */
export function canEditProfile(role: WorkspaceRole): boolean {
  return role !== "editor";
}

/** Only owners (and admins) change who is on the team. */
export function canManageTeam(role: WorkspaceRole): boolean {
  return role === "admin" || role === "owner";
}

/**
 * School–instructor relationships, read from either desk. Mirrors
 * supabase/migrations/20261205120100_school_instructor_relationships.sql; the
 * RPCs there decide every transition and the roles it accepts.
 */
export type SchoolRelationshipSide = "school" | "instructor";

export type SchoolRelationshipState =
  | "requested_by_instructor"
  | "invited_by_school"
  | "confirmed"
  | "declined"
  | "ended";

export type SchoolRelationshipRole =
  | "founder"
  | "instructor"
  | "guest_instructor"
  | "former_instructor"
  | "student_trainee"
  | "collaborator";

export const SCHOOL_RELATIONSHIP_ROLES: readonly SchoolRelationshipRole[] = [
  "founder",
  "instructor",
  "guest_instructor",
  "former_instructor",
  "student_trainee",
  "collaborator",
];

export const SCHOOL_RELATIONSHIP_ROLE_LABELS: Record<SchoolRelationshipRole, string> = {
  founder: "Founder",
  instructor: "Instructor",
  guest_instructor: "Guest instructor",
  former_instructor: "Former instructor",
  student_trainee: "Student trainee",
  collaborator: "Collaborator",
};

export const SCHOOL_RELATIONSHIP_ROLE_MEANINGS: Record<SchoolRelationshipRole, string> = {
  founder: "Started the school or directs it.",
  instructor: "Teaches there now; this is the only role shown as a current teacher.",
  guest_instructor: "Teaches occasional workshops, not a standing class.",
  former_instructor: "Taught there before and has since moved on.",
  student_trainee: "Learns or trains there as a student.",
  collaborator: "Works with the school on events or projects.",
};

export type SchoolRelationshipHistoryEntry = {
  school_id: string;
  instructor_id: string;
  revision: number;
  actor_user_id: string;
  actor_side: SchoolRelationshipSide;
  action: "request" | "invite" | "approve" | "decline" | "withdraw" | "end";
  occurred_at: string;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown>;
};

export type SchoolRelationship = {
  school_id: string;
  instructor_id: string;
  status: SchoolRelationshipState;
  roles: SchoolRelationshipRole[];
  proposed_roles: SchoolRelationshipRole[] | null;
  proposed_by_side: SchoolRelationshipSide | null;
  proposed_by_user_id: string | null;
  revision: number;
  updated_at: string;
  school_name: string;
  school_slug: string;
  instructor_name: string;
  instructor_slug: string;
  current_teaching_appointment: boolean;
  history: SchoolRelationshipHistoryEntry[];
};

export type EntityMembership = {
  kind: MembershipKind;
  id: string;
  name: string;
  slug: string;
  status: "active" | "needs_review";
  city: string | null;
  image_url: string | null;
  member_role: EntityMemberRole;
};

/** Kinds a member can connect to their public member page (member_connections.entity_kind). */
export type MemberConnectionKind = MembershipKind | "organizer";

/** One public connection: a listing the member chose to show on /u/:username. */
export type MemberConnection = { kind: MemberConnectionKind; id: string };

/** Whether the member connected this listing. */
export function connectionFor(
  connections: readonly MemberConnection[],
  kind: MemberConnectionKind,
  id: string
): boolean {
  return connections.some((connection) => connection.kind === kind && connection.id === id);
}

export type WorkspaceMember = {
  user_id: string;
  email: string;
  display_name: string | null;
  member_role: EntityMemberRole;
  created_at: string;
};

export type WorkspaceEvent = {
  id: string;
  slug: string;
  title: string;
  event_date: string;
  city: string;
  location: string | null;
  image_url: string | null;
};

export type SchoolProfile = {
  id: string;
  name: string;
  slug: string;
  status: string;
  city: string | null;
  state_region: string | null;
  country: string | null;
  address_line1: string | null;
  postal_code: string | null;
  website: string | null;
  instagram: string | null;
  phone: string | null;
  description: string | null;
  image_url: string | null;
};

export type VenueProfile = {
  id: string;
  name: string;
  slug: string;
  status: string;
  city: string | null;
  state_region: string | null;
  country: string | null;
  address_line1: string | null;
  address_line2: string | null;
  postal_code: string | null;
  website: string | null;
  instagram: string | null;
  phone: string | null;
  description: string | null;
  visit_access_note: string | null;
  image_url: string | null;
};

export type InstructorProfile = {
  id: string;
  name: string;
  slug: string;
  status: string;
  city: string | null;
  state_region: string | null;
  country: string | null;
  organization: string | null;
  website: string | null;
  instagram: string | null;
  description: string | null;
  image_url: string | null;
  /** CSS object-position for the portrait, "x% y%"; null is centred. */
  image_position?: string | null;
  specialties?: string[];
  artist_id?: string | null;
  linked_profile?: { kind: "dj" | "artist"; id: string; name: string; slug: string } | null;
};

export type DjProfile = DjPresentation & {
  id: string;
  name: string;
  slug: string;
  status: string;
  city: string | null;
  state_region: string | null;
  country: string | null;
  website: string | null;
  instagram: string | null;
  description: string | null;
  image_url: string | null;
  music_url: string | null;
  /** The fields below arrive once the DJ profile Phase 1 migration is applied. */
  tagline?: string | null;
  cover_image_url?: string | null;
  specialties?: string[];
  influences?: string | null;
  interests?: string | null;
  social_links?: Record<string, string>;
  music_links?: string[];
  top_friends?: WorkspaceTopFriend[];
  artist_id?: string | null;
  linked_profile?: { kind: "instructor" | "artist"; id: string; name: string; slug: string } | null;
};

/** A saved Top 7 pick as the team sees it; picks that stopped being public carry no detail. */
export type WorkspaceTopFriend = {
  position: number;
  kind: TopFriendKind;
  available: boolean;
  id?: string;
  name?: string;
  slug?: string;
  image_url?: string | null;
};

/** One Top 7 pick as dj_top_friends_save takes it: members by username, listings by id. */
export type TopFriendInput = { position: number; kind: TopFriendKind; id?: string; username?: string };

/** Fields entity_profile_save accepts per kind; name, slug, city and status stay admin-only. */
export type ProfilePatch = {
  school: Partial<Pick<SchoolProfile, "description" | "image_url" | "website" | "instagram" | "phone" | "address_line1" | "postal_code">>;
  venue: Partial<Pick<VenueProfile, "description" | "visit_access_note" | "image_url" | "website" | "instagram" | "phone" | "address_line1" | "address_line2" | "postal_code">>;
  instructor: Partial<Pick<InstructorProfile, "description" | "image_url" | "image_position" | "website" | "instagram" | "organization">> & {
    specialties?: string[];
  };
  dj: DjPresentation & Partial<Pick<DjProfile, "description" | "image_url" | "website" | "instagram" | "music_url" | "tagline" | "cover_image_url" | "influences" | "interests">> & {
    top_friends?: TopFriendInput[];
    specialties?: string[];
    social_links?: Record<string, string>;
    music_links?: string[];
  };
};

export type ClassLevel = "all" | "beginner" | "improver" | "intermediate" | "advanced" | "open";
export const CLASS_LEVEL_LABELS: Record<ClassLevel, string> = {
  all: "All levels",
  beginner: "Beginner",
  improver: "Improver",
  intermediate: "Intermediate",
  advanced: "Advanced",
  open: "Open level",
};

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

export type OfferingStatus = "active" | "paused";

/** Fields one date, or this date onward, may override on a weekly class. */
export type ClassChangeFields = {
  title?: string;
  start_time?: string;
  duration_minutes?: number;
  room?: string | null;
  instructor_name?: string | null;
  notes?: string | null;
  cancelled?: boolean;
};

/** One sparse overlay: `occurrence` is that date only, `future` is that date onward. */
export type SchoolClassChange = {
  /** The school's local date, "YYYY-MM-DD". */
  local_date: string;
  scope: "occurrence" | "future";
  changes: ClassChangeFields;
};

export type SchoolClass = {
  id: string;
  /** The class series this weekly class belongs to (each class is its own series). */
  series_id: string;
  title: string;
  style_term_id: string | null;
  style_name: string | null;
  level: ClassLevel;
  weekday: Weekday;
  /** "HH:MM", 24-hour, in the school's local time. */
  start_time: string;
  duration_minutes: number;
  instructor_id: string | null;
  instructor_name: string | null;
  instructor_slug: string | null;
  room: string | null;
  drop_in_cents: number | null;
  notes: string | null;
  status: OfferingStatus;
  /** Date overrides, oldest first; absent on rows read before they existed. */
  changes?: SchoolClassChange[];
};

export type PrivateOffer = {
  id: string;
  title: string;
  duration_minutes: number;
  price_cents: number;
  instructor_id: string | null;
  instructor_name: string | null;
  instructor_slug: string | null;
  notes: string | null;
  status: OfferingStatus;
  position: number;
};

export type PlanType = "drop_in" | "class_pack" | "membership" | "bootcamp" | "other";
export const PLAN_TYPE_LABELS: Record<PlanType, string> = {
  drop_in: "Drop-in",
  class_pack: "Class pack",
  membership: "Membership",
  bootcamp: "Bootcamp",
  other: "Other",
};

export type PricePlan = {
  id: string;
  name: string;
  plan_type: PlanType;
  price_cents: number;
  class_count: number | null;
  valid_days: number | null;
  notes: string | null;
  status: OfferingStatus;
  position: number;
};

export type SchoolOfferings = { classes: SchoolClass[]; privates: PrivateOffer[]; plans: PricePlan[] };

/** A city's active school class, as the public calendar reads it. */
export type PublicSchoolClass = {
  id: string;
  /** Stable series identity; occurrences are (series_id, local date). */
  series_id: string;
  school_id: string;
  school_slug: string;
  title: string;
  weekday: Weekday;
  start_time: string;
  duration_minutes: number;
  location: string | null;
  city: string | null;
  room?: string | null;
  instructor_name?: string | null;
  notes?: string | null;
  changes?: SchoolClassChange[];
};

type WorkspaceBase = { role: WorkspaceRole; members: WorkspaceMember[]; upcoming: WorkspaceEvent[] };
/** A series as its team sees it: the header plus who manages it. */
export type SeriesWorkspace = {
  id: string;
  name: string;
  slug: string;
  status: string;
  city: string | null;
  image_url: string | null;
  description: string | null;
  organizer_id: string | null;
  organizer_name: string | null;
  venue_id: string | null;
  venue_name: string | null;
};
/** One series team row; a principal is a person or another listing's team. */
export type SeriesTeamMember = {
  principal_kind: "user" | "entity";
  principal_id: string;
  member_role: EntityMemberRole;
  status: string;
  created_at: string;
  email: string | null;
  display_name: string | null;
  entity_name: string | null;
};
export type SeriesTeam = { role: WorkspaceRole; series: SeriesWorkspace; members: SeriesTeamMember[] };
export type EntityWorkspace =
  | (WorkspaceBase & { kind: "school"; entity: SchoolProfile; offerings: SchoolOfferings })
  | (WorkspaceBase & { kind: "venue"; entity: VenueProfile; offerings: null })
  | (WorkspaceBase & { kind: "instructor"; entity: InstructorProfile; offerings: null })
  | (WorkspaceBase & { kind: "dj"; entity: DjProfile; offerings: null });

/** Payloads school_offering_save accepts. `id` absent = create. */
export type SchoolClassInput = Omit<SchoolClass, "id" | "style_name" | "instructor_slug" | "series_id" | "changes">;
export type PrivateOfferInput = Omit<PrivateOffer, "id" | "instructor_slug" | "position"> & { position?: number };
export type PricePlanInput = Omit<PricePlan, "id" | "position"> & { position?: number };
export type OfferingType = "class" | "private" | "plan";

/** What a dancer sees on /s/:slug. Paused offerings never appear. */
export type PublicSchoolOfferings = {
  classes: Omit<SchoolClass, "style_term_id" | "instructor_id" | "status">[];
  privates: Omit<PrivateOffer, "instructor_id" | "status" | "position">[];
  plans: Omit<PricePlan, "status" | "position">[];
};

export type ClaimRelationship = "owner" | "manager" | "staff" | "self";
export const CLAIM_RELATIONSHIP_LABELS: Record<ClaimRelationship, string> = {
  owner: "I own it",
  manager: "I manage it",
  staff: "I work there",
  self: "This is me",
};

export type ClaimStatus = "pending" | "approved" | "rejected" | "withdrawn";

export type EntityClaim = {
  id: string;
  kind: ManagedKind;
  entity_id: string;
  name: string;
  slug: string;
  relationship: ClaimRelationship;
  status: ClaimStatus;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  listing_status: string;
  workspace_role: WorkspaceRole | null;
};

export type AdminEntityClaim = {
  id: string;
  kind: ManagedKind;
  entity_id: string;
  entity_name: string;
  entity_slug: string;
  entity_city: string | null;
  entity_status: string;
  user_id: string;
  email: string;
  display_name: string | null;
  relationship: ClaimRelationship;
  message: string | null;
  status: ClaimStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  active_owner_count: number;
};

/** An instructor's offer as the listing team sees it, private pricing included. */
export type ManagedTeachingOffer = TeachingOffer & {
  private_price_cents: number | null;
  private_notes: string | null;
};

/** instructor_teaching_manage: offers, usual hours and intake for the listing team. */
export type InstructorTeachingManage = {
  offers: ManagedTeachingOffer[];
  hours: TeachingWindow[];
  time_zone: string | null;
  /** Stored setting; `intake_effective` is what students see. */
  intake: TeachingIntake;
  intake_effective: TeachingIntake;
  announcement: string | null;
  announcement_at: string | null;
  has_controller: boolean;
  is_controller: boolean;
};

/** instructor_offer_save payload. Leave the public price fields all empty or all set. */
export type TeachingOfferInput = {
  service: TeachingService;
  title: string | null;
  description: string | null;
  audience: TeachingAudience;
  delivery: TeachingDelivery;
  levels: TeachingLevel[];
  style_ids: string[];
  metro_slug: string | null;
  price_cents: number | null;
  price_currency: string | null;
  price_unit: PriceUnit | null;
  private_price_cents: number | null;
  private_notes: string | null;
};

/** One line of the instructor's own history; nothing here is verified. */
export type ProfileEntryKind = "training" | "certification";
export type ProfileEntry = {
  kind: ProfileEntryKind;
  title: string;
  /** Where or with whom (training), or the issuer (certification). */
  source: string | null;
  /** Training only. */
  year_from: number | null;
  /** End year for training; the year for a certification. */
  year_to: number | null;
};

export type ProfileBasicsInput = {
  introduction: string | null;
  biography: string | null;
  philosophy: string | null;
  years_dancing: number | null;
  years_teaching: number | null;
};

export type ProfileServiceAreaInput = { metro_slug: string; neighborhood: string | null };

/** Partial: only keys present change, in one transaction. */
export type ProfileSelectionsInput = Partial<{
  style_ids: string[];
  levels: TeachingLevel[];
  language_codes: string[];
  primary_metro_slug: string | null;
  service_areas: ProfileServiceAreaInput[];
}>;

/** instructor_profile_manage: the professional profile with the ids editors need. */
export type ManagedInstructorProfile = ProfileBasicsInput & {
  levels: TeachingLevel[];
  primary_metro_slug: string | null;
  style_ids: string[];
  language_codes: string[];
  service_areas: (ProfileServiceAreaInput & { metro_name: string })[];
  entries: ProfileEntry[];
};

export type ProfileNeighborhoodOption = { metro_slug: string; borough: string | null; slug: string };
export type InstructorProfileManage = {
  profile: ManagedInstructorProfile;
  options: { languages: { code: string; name: string }[]; neighborhoods: ProfileNeighborhoodOption[] };
};

/** One gallery photo as the listing team sees it. */
export type ProfileGalleryPhoto = { id?: string; url: string; alt: string; position?: number };
export type ProfileVideoProvider = "youtube" | "vimeo";
export type ProfileVideo = { provider: ProfileVideoProvider; video_id: string; title: string | null; position?: number };
export type ProfileSocialNetwork = "facebook" | "tiktok" | "youtube" | "soundcloud" | "mixcloud" | "spotify" | "apple_music" | "bandcamp";
export type InstructorMediaManage = {
  photo_url: string | null;
  cover_url: string | null;
  gallery: ProfileGalleryPhoto[];
  videos: ProfileVideo[];
  links: Partial<Record<ProfileSocialNetwork, string>>;
};

const USD_WHOLE = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const USD_CENTS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/** 2000 → "$20", 1250 → "$12.50". Prices are stored as integer cents. */
export function formatCents(cents: number): string {
  return (cents % 100 === 0 ? USD_WHOLE : USD_CENTS).format(cents / 100);
}

/** "19:30" → "7:30 PM". */
export function formatClock(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}
