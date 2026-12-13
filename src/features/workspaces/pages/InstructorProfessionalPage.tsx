import { useCallback, useState } from "react";
import { useParams } from "react-router-dom";
import { InstructorProfileView } from "../../entities/components/profiles/instructor/InstructorProfile";
import { useInstructorTeaching } from "../../entities/hooks/useInstructorTeaching";
import { useEducationalEvents } from "../../entities/hooks/useEducationalEvents";
import type { PublicInstructorProfile } from "../../entities/model/professionalProfile";
import { ProfilePreviewDraft } from "../components/professional/profilePreviewDraft";
import { WorkspaceAccessError } from "../api/workspacesRepo";
import { saveInstructorAnnouncement } from "../api/workspacesRepo";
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
        workspace.kind === "instructor" && canEditProfile(workspace.role) ? (
          <ProfessionalBody key={`${workspace.entity.id}:${workspace.role}`} workspace={workspace} />
        ) : (
          <p className="ws-note" role="status">{ACCESS_MESSAGE}</p>
        )
      }
    </WorkspaceFrame>
  );
}

function ProfessionalBody({ workspace }: { workspace: Extract<EntityWorkspace, { kind: "instructor" }> }) {
  const instructorId = workspace.entity.id;
  const query = useManageInstructorProfile(instructorId);
  const mediaQuery = useManageInstructorMedia(instructorId);
  const [draftReaders] = useState(() => new Set<() => Partial<PublicInstructorProfile>>());
  const [preview, setPreview] = useState<PublicInstructorProfile | null>(null);
  const teaching = useInstructorTeaching(workspace.entity.slug).data ?? null;
  // The preview reads the saved events only: no draft event can appear here.
  const [announcementDraft, setAnnouncementDraft] = useState("");
  const educational = useEducationalEvents(instructorId).data ?? null;
  const [dirtyGroups, setDirtyGroups] = useState<Record<string, boolean>>({});
  const onDirtyChange = useCallback((group: string, dirty: boolean) => {
    setDirtyGroups((current) => (current[group] === dirty ? current : { ...current, [group]: dirty }));
  }, []);
  const leaveDialog = useDjUnsavedWarning(Object.values(dirtyGroups).some(Boolean), "Leave without saving your profile changes?");
  const saveAnnouncement = async () => {
    await saveInstructorAnnouncement(instructorId, announcementDraft || null);
  };

  if (query.isPending || mediaQuery.isPending) return <p className="ws-note" role="status">Loading the professional profile…</p>;
  if (query.isError || mediaQuery.isError) {
    return (
      <p className={(query.error ?? mediaQuery.error) instanceof WorkspaceAccessError ? "ws-note" : "ws-status ws-status--error"} role={(query.error ?? mediaQuery.error) instanceof WorkspaceAccessError ? "status" : "alert"}>
        {(query.error ?? mediaQuery.error) instanceof WorkspaceAccessError ? ACCESS_MESSAGE : errorMessage(query.error ?? mediaQuery.error)}
      </p>
    );
  }
  const { profile, options } = query.data;
  const media = mediaQuery.data;
  const props = { instructorId, profile, onDirtyChange };
  return (
    <ProfilePreviewDraft.Provider value={draftReaders}>
    <div className="ws-body ws-body--measure ws-teaching ws-professional">
      <p className="ws-note">Each part saves on its own. Offers and usual hours are on the Profile page.</p>
      <ProfileBasicsEditor {...props} />
      <ProfileStylesLevelsEditor {...props} />
      <ProfilePlacesEditor {...props} options={options} />
      <ProfileTrainingEditor {...props} />
      <ProfileMediaEditor instructorId={instructorId} media={media} profile={profile} onDirtyChange={onDirtyChange} />
      <ProfileLinksEditor instructorId={instructorId} media={media} onDirtyChange={onDirtyChange} />
      <section className="ws-teaching__part" aria-labelledby="instructor-announcement">
        <h2 id="instructor-announcement">Announcement</h2>
        <p className="ws-note">A short public announcement saved followers see once. 500 characters max.</p>
        <textarea
          value={announcementDraft}
          onChange={(event) => setAnnouncementDraft(event.target.value)}
          maxLength={500}
          rows={3}
          className="ws-input"
        />
        <button
          type="button"
          disabled={announcementDraft === ""}
          onClick={saveAnnouncement}
        >
          Save announcement
        </button>
      </section>
      <section className="ws-teaching__part" aria-labelledby="instructor-preview">
        <h2 id="instructor-preview">Preview</h2>
        <button type="button" className="desk__action" aria-expanded={preview !== null} onClick={() => setPreview(preview ? null : Object.assign({
          listed_by_instructor: true,
          specialties: workspace.entity.specialties ?? [],
          photo_url: media.photo_url ?? undefined,
          cover_url: media.cover_url ?? undefined,
        }, ...Array.from(draftReaders, (read) => read())))}>
          {preview ? "Close preview" : "Preview profile"}
        </button>
        {preview && <>
          <p className="ws-note">Preview, not published. Close and reopen it to see newer edits.</p>
          <InstructorProfileView preview data={{ profile: preview, teaching, educational }} detail={{
            entity: { ...workspace.entity, kind: "instructor" },
            upcoming: workspace.upcoming.map((event) => ({ ...event, city: event.city ?? "" })),
            past: [], related: [],
          }} />
        </>}
      </section>
      {leaveDialog}
    </div>
    </ProfilePreviewDraft.Provider>
  );
}
