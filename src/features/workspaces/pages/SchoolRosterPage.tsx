import { useParams } from "react-router-dom";
import SchoolRoster from "../components/SchoolRoster";
import WorkspaceFrame from "../components/WorkspaceFrame";
import type { EntityWorkspace } from "../model";

/**
 * The same relationships from two desks: a school's Roster and an
 * instructor's Schools (session 113). Nothing here is public (114).
 */
export default function SchoolRosterPage({ kind }: { kind: "school" | "instructor" }) {
  const { id } = useParams<{ id: string }>();
  if (!id) return null;
  return (
    <WorkspaceFrame kind={kind} id={id} section={kind === "school" ? "Roster" : "Schools"}>
      {(workspace: EntityWorkspace) => (
        <SchoolRoster
          side={kind === "school" ? "school" : "instructor"}
          listingId={workspace.entity.id}
          counterpart={kind === "school" ? "instructor" : "school"}
        />
      )}
    </WorkspaceFrame>
  );
}