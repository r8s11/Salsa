import type { SeriesTeamMember } from "./model";

/** "School · 2" style label for one principal: a person or another listing's team. */
export function seriesPrincipalLabel(member: SeriesTeamMember): string {
  if (member.principal_kind === "entity") return member.entity_name ?? "A listing";
  return member.display_name?.trim() || member.email || "A person";
}
