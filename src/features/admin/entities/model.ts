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

/** Record-sheet field labels each quality issue points at, so a placeholder can say it is flagged. */
export const QUALITY_ISSUE_FIELDS: Record<string, string[]> = {
  missing_city: ["City", "Address city / locality"],
  missing_description: ["Description"],
  missing_image: ["Image", "Logo"],
  missing_website: ["Website"],
  missing_organization: ["Organization"],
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

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  needs_review: "Needs review",
  suspended: "Suspended",
  archived: "Archived",
};

/** Database enum text (`needs_review`) as the label a reader expects (`Needs review`). */
export function statusText(status: string): string {
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase());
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

const trimmed = (value: string | null | undefined) => value?.trim() || null;

/** A pasted bare domain saves as a working link: schemeless input gains https://. */
const withHttps = (value: string | null | undefined) => {
  const text = value?.trim() || "";
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) return text;
  return text.startsWith("//") ? `https:${text}` : `https://${text}`;
};

/**
 * The RPC payload for one kind. Every kind sends the shared identity fields; each
 * branch adds only the fields that kind owns, so an absent field is never sent.
 */
export function entityPayload(kind: EntityKind, form: EntityForm): Record<string, string | null> {
  const common = {
    name: form.name.trim(),
    slug: trimmed(form.slug),
    status: form.status,
    description: trimmed(form.description),
    image_url: withHttps(form.image_url),
    city: trimmed(form.city),
    website: withHttps(form.website),
    instagram: trimmed(form.instagram),
  };
  const located = { state_region: trimmed(form.state_region), country: trimmed(form.country) };
  if (kind === "series") return { ...common, venue_id: form.venue_id || null, organizer_id: form.organizer_id || null };
  if (kind === "organizer") return { ...common, ...located, category: trimmed(form.category) };
  if (kind === "school") {
    return {
      ...common,
      ...located,
      metro_slug: trimmed(form.metro_slug),
      borough: form.metro_slug === "new-york-city" ? trimmed(form.borough) : null,
      address: trimmed(form.address),
      phone: trimmed(form.phone),
    };
  }
  if (kind === "dj") return { ...common, ...located };
  return { ...common, ...located, organization: trimmed(form.organization) };
}

/** "Salsa Lab" → "salsa-lab": the slug the server generates when the field is left blank. */
export function slugPreview(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** How two records of one entity are compared: compatibility-normalized, trimmed, lowercased, single-spaced. */
export const identityName = (name: string) => name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Rows that look like the one being typed: the same name (exact after
 * normalizing case and spacing) or a shared slug. `rows` is the kind's full
 * directory; `slug` is the public URL that will be taken.
 */
export function findEntityDuplicates(rows: AdminEntityRow[], form: EntityForm, excludeId?: string | null): AdminEntityRow[] {
  const name = identityName(form.name);
  const slug = (form.slug.trim() || slugPreview(form.name)).toLowerCase();
  if (!name && !slug) return [];
  return rows.filter((row) => {
    if (row.id === excludeId) return false;
    return (name && identityName(row.name) === name) || (slug && row.slug?.toLowerCase() === slug);
  });
}

export function validateEntityForm(form: EntityForm) {
  if (!form.name.trim()) return { field: "name", message: "Name is required." };
  if (form.slug.trim() && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) {
    return { field: "slug", message: "Use lowercase letters, numbers, and hyphens only." };
  }
  for (const [field, label, value] of [["website", "Website", form.website], ["image", "Image URL", form.image_url]] as const) {
    const raw = value.trim();
    // A bare domain is fine (the payload adds https://); another scheme or
    // whitespace makes it unusable as a link.
    const otherScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) && !/^https?:\/\//i.test(raw);
    if (raw && (otherScheme || !/^https?:\/\/\S+$/.test(withHttps(raw) ?? ""))) return { field, message: `${label} must be a valid HTTP or HTTPS URL.` };
  }
  return null;
}
