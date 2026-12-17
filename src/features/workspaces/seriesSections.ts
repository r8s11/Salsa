import type { WorkspaceRole } from "./model";

export type SeriesSectionKey = "overview" | "team";
export type SeriesSectionLink = { key: SeriesSectionKey; label: string; to: string };

/** Series sections: everyone sees the overview; only owners manage the team. */
export function seriesSections(id: string, role: WorkspaceRole): SeriesSectionLink[] {
  const base = `/host/series/${id}`;
  const sections: SeriesSectionLink[] = [{ key: "overview", label: "Overview", to: base }];
  if (role === "owner" || role === "admin") {
    sections.push({ key: "team", label: "Team", to: `${base}/team` });
  }
  return sections;
}
