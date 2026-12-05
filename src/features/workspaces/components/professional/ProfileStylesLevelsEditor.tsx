import { useProfilePreviewDraft } from "./profilePreviewDraft";
import { useState } from "react";
import type { TeachingLevel } from "../../../entities/model/teaching";
import { useDanceStyleOptions } from "../../hooks/useDanceStyleOptions";
import { useSaveProfileSelections } from "../../hooks/useInstructorProfessionalProfile";
import type { ManagedInstructorProfile } from "../../model";
import ProfileGroupForm from "./ProfileGroupForm";
import { LevelChoices, StyleChoices } from "./ProfileChoices";

type EditorProps = { instructorId: string; profile: ManagedInstructorProfile; onDirtyChange: (id: string, dirty: boolean) => void };

const sameSet = <T,>(a: T[], b: T[]) => a.length === b.length && a.every((item) => b.includes(item));

export default function ProfileStylesLevelsEditor({ instructorId, profile, onDirtyChange }: EditorProps) {
  const styles = useDanceStyleOptions();
  const save = useSaveProfileSelections(instructorId);
  const [styleIds, setStyleIds] = useState<string[]>(profile.style_ids);
  const [levels, setLevels] = useState<TeachingLevel[]>(profile.levels);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const dirty = !sameSet(styleIds, profile.style_ids) || !sameSet(levels, profile.levels);
  useProfilePreviewDraft(() => ({
    levels,
    styles: (styles.data ?? []).filter(({ id }) => styleIds.includes(id)).map((style) => {
      const parent = styles.data?.find(({ id }) => id === style.parent_id);
      return { ...style, parent_slug: parent?.slug ?? null, parent_name: parent?.name ?? null };
    }),
  }));

  function submit() {
    if (styleIds.length > 20) {
      setError("Choose up to 20 styles.");
      return;
    }
    setError("");
    save.mutate(
      { style_ids: styleIds, levels },
      {
        onSuccess: (next) => {
          setStyleIds(next.style_ids);
          setLevels(next.levels);
          setDone(true);
        },
      }
    );
  }

  return (
    <ProfileGroupForm
      id="profile-styles"
      title="Styles and levels"
      description="What you teach and the students you teach it to."
      dirty={dirty}
      saving={save.isPending}
      saved={done}
      error={save.error}
      onSave={submit}
      onDirtyChange={onDirtyChange}
    >
      {styles.isPending && <p className="ws-note" role="status">Loading styles…</p>}
      {styles.isError && <p className="ws-field__error" role="alert">Styles did not load. Reload the page to try again.</p>}
      {styles.data && styles.data.length === 0 && <p className="ws-note">No styles are available yet.</p>}
      {styles.data && styles.data.length > 0 && (
        <StyleChoices
          styles={styles.data}
          value={styleIds}
          onChange={(next) => {
            setDone(false);
            setStyleIds(next);
          }}
          error={error}
          errorId="profile-styles-error"
        />
      )}
      <LevelChoices
        value={levels}
        onChange={(next) => {
          setDone(false);
          setLevels(next);
        }}
      />
    </ProfileGroupForm>
  );
}
