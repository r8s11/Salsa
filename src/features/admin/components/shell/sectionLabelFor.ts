import {
  MANAGED_KINDS,
  MANAGED_KIND_LABELS,
  WORKSPACE_SEGMENTS,
} from "../../../workspaces/model";

const SECTION_LABEL: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/events": "Events",
  "/admin/events/import": "Bulk Upload",
  "/admin/events/import-flyers": "Events · Import Flyers",
  "/admin/users": "Users",
  "/admin/submissions": "Event Submissions",
  "/admin/itineraries": "Weekly Itineraries",
  "/admin/organizer-requests": "Organizer Requests",
  "/admin/founder-requests": "Founder Requests",
  "/admin/claims": "Listing Claims",
  "/admin/requests": "Listing Requests",
  "/admin/venues": "Venues",
  "/admin/schools": "Schools",
  "/admin/instructors": "Artists",
  "/admin/djs": "DJs",
  "/admin/organizers": "Organizers",
  "/admin/series": "Series",
  "/admin/tags": "Tags",
  "/admin/activity": "Activity",
  "/admin/analytics": "Analytics",
  "/admin/settings": "Settings",
  "/host": "Host · Dashboard",
  "/host/events": "Host · My Events",
  "/host/events/new": "Host · New Event",
  "/host/events/import": "Host · Import Events",
  "/host/events/import-flyers": "Host · Import Flyers",
  "/host/organization": "Host · Organization",
};

/**
 * Trailing segments of /host/events/:eventId routes. Checked before the
 * broad event-detail fallback so a nested action never reports itself as
 * "Event Details".
 */
const HOST_EVENT_CHILD_LABEL: Record<string, string> = {
  edit: "Host · Edit Event",
  attendees: "Host · Attendees",
  "check-in": "Host · Check-in",
};

/** Trailing segment of /host/{schools|venues|instructors|djs}/:id/<section>. */
const WORKSPACE_SECTION_LABEL: Record<string, string> = {
  timetable: "Timetable",
  privates: "Privates",
  prices: "Prices",
  roster: "Roster",
  schools: "Schools",
  profile: "Profile",
  requests: "Requests",
  team: "Team",
  events: "Events",
  residencies: "Residencies",
  bookings: "Bookings",
};

export function sectionLabelFor(pathname: string): string {
  if (SECTION_LABEL[pathname]) return SECTION_LABEL[pathname];
  if (pathname.startsWith("/host/events/")) {
    const trailing = pathname.split("/").filter(Boolean).slice(3).join("/");
    return HOST_EVENT_CHILD_LABEL[trailing] ?? "Host · Event Details";
  }
  const [, host, segment, , section] = pathname.split("/");
  const workspaceKind = MANAGED_KINDS.find((kind) => WORKSPACE_SEGMENTS[kind] === segment);
  if (host === "host" && workspaceKind) {
    if (workspaceKind === "instructor" && section === "events") {
      const [, , , , , eventId, action] = pathname.split("/");
      return `Artist · ${action === "rsvps" ? "RSVP roster" : eventId === "new" ? "Create event" : eventId ? "Edit event" : "Events"}`;
    }
    const sectionName = section ? WORKSPACE_SECTION_LABEL[section] : "Overview";
    return `${MANAGED_KIND_LABELS[workspaceKind]} · ${sectionName ?? "Overview"}`;
  }
  if (pathname === "/host" || pathname.startsWith("/host/")) return SECTION_LABEL["/host"];
  let sectionPath = "/admin";
  for (const path in SECTION_LABEL) {
    if (path.length > sectionPath.length && pathname.startsWith(`${path}/`)) {
      sectionPath = path;
    }
  }
  return SECTION_LABEL[sectionPath];
}
