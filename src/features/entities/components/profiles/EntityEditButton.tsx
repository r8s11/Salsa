import { Pencil } from "lucide-react";
import ButtonLink from "../../../../components/ui/ButtonLink";
import { useAuth } from "../../../../contexts/useAuth";
import { useMyEntityMemberships } from "../../../workspaces/hooks/useMyEntityMemberships";
import { workspacePath } from "../../../workspaces/model";
import type { PublicEntityKind } from "../../model";

/** Use existing protected editors; this affordance grants no additional permissions. */
export function EntityEditButton({ kind, id }: { kind: PublicEntityKind; id: string }) {
  const { user, isAdmin } = useAuth();
  const { data: memberships } = useMyEntityMemberships();
  if (!user) return null;

  if (isAdmin && ["school", "instructor", "venue", "organizer", "series"].includes(kind)) {
    return (
      <ButtonLink to={`/admin/${kind === "series" ? "series" : `${kind}s`}/${id}`} variant="secondary">
        <Pencil size={16} aria-hidden="true" />
        Edit {kind === "instructor" ? "profile" : kind}
      </ButtonLink>
    );
  }

  // Every workspace role opens the workspace; the workspace itself gates each section.
  const membership = memberships?.find((member) => member.kind === kind && member.id === id);
  if (!membership || membership.kind === "series") return null;
  return (
    <ButtonLink to={workspacePath(membership.kind, id)} variant="secondary">
      <Pencil size={16} aria-hidden="true" />
      Manage this listing
    </ButtonLink>
  );
}
