import {
  MEMBER_ROLE_LABELS,
  canEditProfile,
  canManageTeam,
  workspacePath,
  type ManagedKind,
  type WorkspaceRole,
  type WorkspaceSection,
} from "./model";

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  ...MEMBER_ROLE_LABELS,
  admin: "Platform admin",
};

export type WorkspaceSectionLink = {
  key: "overview" | WorkspaceSection;
  label: string;
  to: string;
};

/**
 * The pages one listing's workspace offers this role. The sidebar and the
 * in-page section links read the same list, so neither can offer a page the
 * other hides (Team is owners', Profile is owners' and managers').
 */
export function workspaceSections(
  kind: ManagedKind,
  id: string,
  role: WorkspaceRole
): WorkspaceSectionLink[] {
  const sections: WorkspaceSectionLink[] = [
    { key: "overview", label: "Overview", to: workspacePath(kind, id) },
  ];
  if (kind === "school") {
    sections.push(
      { key: "timetable", label: "Timetable", to: workspacePath(kind, id, "timetable") },
      { key: "privates", label: "Privates", to: workspacePath(kind, id, "privates") },
      { key: "prices", label: "Prices", to: workspacePath(kind, id, "prices") }
    );
  }
  // The roster is the school-instructor relationship list; the server reads and
  // writes it for owners and managers only, so editors never see the link.
  if ((kind === "school" || kind === "instructor") && role !== "editor") {
    sections.push(
      kind === "school"
        ? { key: "roster", label: "Roster", to: workspacePath(kind, id, "roster") }
        : { key: "schools", label: "Schools", to: workspacePath(kind, id, "schools") }
    );
  }
  if (kind === "instructor" && (role === "owner" || role === "manager")) {
    sections.push({ key: "events", label: "Events", to: workspacePath(kind, id, "events") });
  }
  if (canEditProfile(role)) {
    sections.push({ key: "profile", label: "Profile", to: workspacePath(kind, id, "profile") });
    // The structured professional profile: owners, managers and admins, like the server.
    if (kind === "instructor") {
      sections.push({ key: "professional", label: "Professional profile", to: workspacePath(kind, id, "professional") });
    }
    sections.push({ key: "requests", label: "Requests", to: workspacePath(kind, id, "requests") });
  }
  // DJ profile edits are Owner/admin only (Phase 2); booking inquiries belong to the owner alone.
  if (kind === "dj" && (role === "owner" || role === "admin")) {
    sections.push({ key: "residencies", label: "Residencies", to: workspacePath(kind, id, "residencies") });
  }
  if (kind === "dj" && role === "owner") {
    sections.push({ key: "bookings", label: "Bookings", to: workspacePath(kind, id, "bookings") });
    sections.push({ key: "guestbook", label: "Guestbook", to: workspacePath(kind, id, "guestbook") });
    sections.push({ key: "stats", label: "Stats", to: workspacePath(kind, id, "stats") });
  }
  // Private lesson inquiries: the instructor's owner only. The server further
  // requires the verified controller; managers, editors and admins never see it.
  if (kind === "instructor" && role === "owner") {
    sections.push({ key: "inquiries", label: "Inquiries", to: workspacePath(kind, id, "inquiries") });
    // Instructor stats carry the same controller guard as the owner RPC.
    sections.push({ key: "stats", label: "Stats", to: workspacePath(kind, id, "stats") });
  }
  if (canManageTeam(role)) {
    sections.push({ key: "team", label: "Team", to: workspacePath(kind, id, "team") });
  }
  return sections;
}
