import type { MemberConnectionKind, MembershipKind } from "./model";

/** People-facing name of a membership kind; series are their own listing type. */
export const MEMBERSHIP_KIND_LABELS: Record<MembershipKind, string> = {
  school: "School",
  venue: "Venue",
  instructor: "Artist",
  dj: "DJ",
  series: "Series",
};

/** Where a membership row's workspace lives (series have their own segment). */
export function membershipPath(kind: MembershipKind, id: string): string {
  switch (kind) {
    case "series": return `/host/series/${id}`;
    case "school": return `/host/schools/${id}`;
    case "venue": return `/host/venues/${id}`;
    case "instructor": return `/host/instructors/${id}`;
    case "dj": return `/host/djs/${id}`;
  }
}

/** Public listing URL of a membership kind. */
export function membershipPublicPath(kind: MembershipKind, slug: string): string {
  switch (kind) {
    case "series": return `/series/${slug}`;
    case "school": return `/s/${slug}`;
    case "venue": return `/v/${slug}`;
    case "instructor": return `/i/${slug}`;
    case "dj": return `/dj/${slug}`;
  }
}

/** Public URL of any connectable kind, organizer included. */
export function connectionPublicPath(kind: MemberConnectionKind, slug: string): string {
  return kind === "organizer" ? `/o/${slug}` : membershipPublicPath(kind, slug);
}

/** Where a connection's workspace lives; organizers are managed outside the workspace pages. */
export function connectionWorkspacePath(kind: MemberConnectionKind, id: string): string | null {
  return kind === "organizer" ? null : membershipPath(kind, id);
}
