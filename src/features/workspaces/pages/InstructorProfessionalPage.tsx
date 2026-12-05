import { useCallback, useState } from "react";
import { useParams } from "react-router-dom";
import { WorkspaceAccessError } from "../api/workspacesRepo";
import ProfileBasicsEditor from "../components/professional/ProfileBasicsEditor";
import ProfilePlacesEditor from "../components/professional/ProfilePlacesEditor";
import ProfileStylesLevelsEditor from "../components/professional/ProfileStylesLevelsEditor";
import ProfileTrainingEditor from "../components/professional/ProfileTrainingEditor";
import ProfileMediaEditor from "../components/professional/ProfileMediaEditor";
import ProfileLinksEditor from "../components/professional/ProfileLinksEditor";
import WorkspaceFrame from "../components/WorkspaceFrame";
import "../components/professional/ProfessionalProfile.css";
import "../components/InstructorTeachingEditor.css";
import { errorMessage } from "../hooks/useEntityWorkspace";
import { useDjUnsavedWarning } from "../hooks/useDjUnsavedWarning";
import { useManageInstructorProfile } from "../hooks/useInstructorProfessionalProfile";
import { useManageInstructorMedia } from "../hooks/useInstructorMedia";
import { canEditProfile, type EntityWorkspace } from "../model";

const ACCESS_MESSAGE = "Editors keep the timetable, privates and prices up to date; only owners and managers change the public profile.";

export default function InstructorProfessionalPage() {
  const { id = "" } = useParams();
  return (
    <WorkspaceFrame kind="instructor" id={id} section="Professional profile">
      {(workspace) =>
        canEditProfile(workspace.role) ? (
          <ProfessionalBody key={`${workspace.entity.id}:${workspace.role}`} workspace={workspace} />
        ) : (
          <p className="ws-note" role="status">{ACCESS_MESSAGE}</p>
        )
      }
    </WorkspaceFrame>
  );
}

function ProfessionalBody({ workspace }: { workspace: EntityWorkspace }) {
  const instructorId = workspace.entity.id;
  const query = useManageInstructorProfile(instructorId);
  const mediaQuery = useManageInstructorMedia(instructorId);
  const [dirtyGroups, setDirtyGroups] = useState<Record<string, boolean>>({});
  const onDirtyChange = useCallback((group: string, dirty: boolean) => {
    setDirtyGroups((current) => (current[group] === dirty ? current : { ...current, [group]: dirty }));
  }, []);
  useDjUnsavedWarning(Object.values(dirtyGroups).some(Boolean), "Leave without saving your profile changes?");

  if (query.isPending || mediaQuery.isPending) return <p className="ws-note" role="status">Loading the professional profile…</p>;
  if (query.isError || mediaQuery.isError) {
    return (
      <p className={(query.error ?? mediaQuery.error) instanceof WorkspaceAccessError ? "ws-note" : "ws-status ws-status--error"} role={(query.error ?? mediaQuery.error) instanceof WorkspaceAccessError ? "status" : "alert"}>
        {(query.error ?? mediaQuery.error) instanceof WorkspaceAccessError ? ACCESS_MESSAGE : errorMessage(query.error)}
      </p>
    );
  }
  const { profile, options } = query.data;
  const media = mediaQuery.data;
  const props = { instructorId, profile, onDirtyChange };
  return (
    <div className="ws-body ws-body--measure ws-teaching ws-professional">
      <p className="ws-note">Each part saves on its own. Offers and usual hours are on the Profile page.</p>
      <ProfileBasicsEditor {...props} />
      <ProfileStylesLevelsEditor {...props} />
      <ProfilePlacesEditor {...props} options={options} />
      <ProfileTrainingEditor {...props} />
      <ProfileMediaEditor instructorId={instructorId} media={media} profile={profile} onDirtyChange={onDirtyChange} />
      <ProfileLinksEditor instructorId={instructorId} media={media} onDirtyChange={onDirtyChange} />
    </div>
  );
}
