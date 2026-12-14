export const ADMIN_ENTITY_KINDS = ["series", "organizer", "school", "instructor", "dj"] as const;
export type EntityKind = (typeof ADMIN_ENTITY_KINDS)[number];
export type EntityStatus = "active" | "needs_review" | "archived" | "suspended";

export interface AdminLinkedEvent {
  id: string;
  title: string;
  status: string;
  event_date: string;
}

/** An approved event an admin can link to a DJ (admin_dj_event_candidates). */
export interface AdminDjEventCandidate {
  id: string;
  title: string;
  event_date: string;
  location: string | null;
}

export interface AdminEntityRow {
  id: string;
  kind: EntityKind;
  name: string;
  slug: string | null;
  status: EntityStatus;
  description: string | null;
  image_url: string | null;
  city: string | null;
  metro_slug?: string | null;
  borough?: string | null;
  website: string | null;
  instagram: string | null;
  address?: string | null;
  address_line1?: string | null;
  state_region?: string | null;
  country?: string | null;
  phone?: string | null;
  organization?: string | null;
  category?: string | null;
  venue_id?: string | null;
  organizer_id?: string | null;
  quality_issues: string[];
  linked_events: AdminLinkedEvent[];
}

export type EntityForm = {
  name: string;
  slug: string;
  status: EntityStatus;
  description: string;
  image_url: string;
  city: string;
  metro_slug?: string;
  borough?: string;
  website: string;
  instagram: string;
  state_region: string;
  country: string;
  address: string;
  phone: string;
  organization: string;
  category: string;
  venue_id: string;
  organizer_id: string;
};

/** The admin route segment for a kind: `series` and `organizers` are irregular. */
export function entityAdminPath(kind: EntityKind): string {
  if (kind === "series") return "/admin/series";
  if (kind === "organizer") return "/admin/organizers";
  return `/admin/${kind}s`;
}

export const ENTITY_LABELS: Record<EntityKind, { singular: string; plural: string }> = {
  series: { singular: "Series", plural: "Series" },
  organizer: { singular: "Organizer", plural: "Organizers" },
  school: { singular: "School", plural: "Schools" },
  instructor: { singular: "Instructor", plural: "Instructors" },
  dj: { singular: "DJ", plural: "DJs" },
};

export const QUALITY_ISSUE_LABELS: Record<string, string> = {
  missing_city: "Missing city",
  missing_description: "Missing description",
  missing_image: "Missing image",
  missing_website: "Missing website",
  missing_slug: "Missing public URL slug",
  possible_duplicate: "Possible duplicate",
  missing_location: "Missing location",
  missing_contact: "Missing contact information",
  missing_organization: "Missing organization",
};

export function qualityIssueLabel(issue: string): string {
  return QUALITY_ISSUE_LABELS[issue] ?? issue.replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase());
}

/** Database enum text (`needs_review`) as the sentence case a reader expects (`needs review`). */
export function statusText(status: string): string {
  return status.replace(/_/g, " ");
}

export function buildEntityForm(row?: AdminEntityRow | null): EntityForm {
  return {
    name: row?.name ?? "",
    slug: row?.slug ?? "",
    status: row?.status ?? "needs_review",
    description: row?.description ?? "",
    image_url: row?.image_url ?? "",
    city: row?.city ?? "",
    metro_slug: row?.metro_slug ?? "",
    borough: row?.borough ?? "",
    website: row?.website ?? "",
    instagram: row?.instagram ?? "",
    state_region: row?.state_region ?? "",
    country: row?.country ?? "",
    address: row?.address ?? row?.address_line1 ?? "",
    phone: row?.phone ?? "",
    organization: row?.organization ?? "",
    category: row?.category ?? "",
    venue_id: row?.venue_id ?? "",
    organizer_id: row?.organizer_id ?? "",
  };
}

export function entityPayload(kind: EntityKind, form: EntityForm): Record<string, string | null> {
  const common = {
    name: form.name.trim(),
    slug: form.slug.trim() || null,
    status: form.status,
    description: form.description.trim() || null,
    image_url: form.image_url.trim() || null,
    city: form.city.trim() || null,
    website: form.website.trim() || null,
    instagram: form.instagram.trim() || null,
  };
  if (kind === "series") {
    return {
      name: common.name,
      slug: common.slug,
      status: common.status,
      description: common.description,
      image_url: common.image_url,
      city: common.city,
      venue_id: form.venue_id || null,
      organizer_id: form.organizer_id || null,
    };
  }
  if (kind === "organizer") {
    return { ...common, state_region: form.state_region.trim() || null, country: form.country.trim() || null, category: form.category.trim() || null };
  }
  if (kind === "school") {
    return {
      name: common.name,
      slug: common.slug,
      status: common.status,
      description: common.description,
      image_url: common.image_url,
      city: common.city,
      metro_slug: form.metro_slug?.trim() || null,
      borough: form.metro_slug === "new-york-city" ? form.borough?.trim() || null : null,
      state_region: form.state_region.trim() || null,
      country: form.country.trim() || null,
      address: form.address.trim() || null,
      website: common.website,
      instagram: common.instagram,
      phone: form.phone.trim() || null,
    };
  }
  if (kind === "dj") {
    return {
      name: common.name,
      slug: common.slug,
      status: common.status,
      description: common.description,
      image_url: common.image_url,
      city: common.city,
      state_region: form.state_region.trim() || null,
      country: form.country.trim() || null,
      website: common.website,
      instagram: common.instagram,
    };
  }
  return {
    name: common.name,
    slug: common.slug,
    status: common.status,
    description: common.description,
    image_url: common.image_url,
    city: common.city,
    state_region: form.state_region.trim() || null,
    country: form.country.trim() || null,
    organization: form.organization.trim() || null,
    website: common.website,
    instagram: common.instagram,
  };
}

export function validateEntityForm(form: EntityForm) {
  if (!form.name.trim()) return { field: "name", message: "Name is required." };
  for (const [field, label, value] of [["website", "Website", form.website], ["image", "Image URL", form.image_url]] as const) {
    if (value.trim() && !/^https?:\/\/\S+$/.test(value.trim())) return { field, message: `${label} must be a valid HTTP or HTTPS URL.` };
  }
  return null;
}
