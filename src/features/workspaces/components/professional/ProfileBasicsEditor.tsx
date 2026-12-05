import { useProfilePreviewDraft } from "./profilePreviewDraft";
import { useState } from "react";
import { useSaveProfileBasics } from "../../hooks/useInstructorProfessionalProfile";
import type { ManagedInstructorProfile, ProfileBasicsInput } from "../../model";
import WorkspaceField from "../WorkspaceField";
import ProfileGroupForm from "./ProfileGroupForm";

type Draft = Record<"introduction" | "biography" | "philosophy" | "years_dancing" | "years_teaching", string>;

const TEXT_LIMITS = { introduction: 300, biography: 5000, philosophy: 1500 } as const;

function draftFrom(profile: ManagedInstructorProfile): Draft {
  return {
    introduction: profile.introduction ?? "",
    biography: profile.biography ?? "",
    philosophy: profile.philosophy ?? "",
    years_dancing: profile.years_dancing === null ? "" : String(profile.years_dancing),
    years_teaching: profile.years_teaching === null ? "" : String(profile.years_teaching),
  };
}

/** Empty → null; a whole number 0–80 → that number; anything else → undefined. */
function parseYears(value: string): number | null | undefined {
  const text = value.trim();
  if (!text) return null;
  if (!/^\d{1,2}$/.test(text) || Number(text) > 80) return undefined;
  return Number(text);
}

function basicsInput(draft: Draft): { input?: ProfileBasicsInput; errors: Partial<Record<keyof Draft, string>> } {
  const errors: Partial<Record<keyof Draft, string>> = {};
  const dancing = parseYears(draft.years_dancing);
  const teaching = parseYears(draft.years_teaching);
  if (dancing === undefined) errors.years_dancing = "Enter a whole number from 0 to 80, or leave it empty.";
  if (teaching === undefined) errors.years_teaching = "Enter a whole number from 0 to 80, or leave it empty.";
  for (const key of Object.keys(TEXT_LIMITS) as (keyof typeof TEXT_LIMITS)[]) {
    if (draft[key].trim().length > TEXT_LIMITS[key]) errors[key] = `Keep this under ${TEXT_LIMITS[key]} characters.`;
  }
  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors,
    input: {
      introduction: draft.introduction.trim() || null,
      biography: draft.biography.trim() || null,
      philosophy: draft.philosophy.trim() || null,
      years_dancing: dancing ?? null,
      years_teaching: teaching ?? null,
    },
  };
}

type EditorProps = { instructorId: string; profile: ManagedInstructorProfile; onDirtyChange: (id: string, dirty: boolean) => void };

export default function ProfileBasicsEditor({ instructorId, profile, onDirtyChange }: EditorProps) {
  const save = useSaveProfileBasics(instructorId);
  const saved = draftFrom(profile);
  const [draft, setDraft] = useState<Draft>(saved);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [done, setDone] = useState(false);
  const dirty = (Object.keys(draft) as (keyof Draft)[]).some((key) => draft[key].trim() !== saved[key].trim());
  useProfilePreviewDraft(() => ({
    introduction: draft.introduction.trim() || undefined,
    biography: draft.biography.trim() || undefined,
    philosophy: draft.philosophy.trim() || undefined,
    years_dancing: parseYears(draft.years_dancing) ?? undefined,
    years_teaching: parseYears(draft.years_teaching) ?? undefined,
  }));
  const set = (key: keyof Draft, value: string) => {
    setDone(false);
    setDraft((current) => ({ ...current, [key]: value }));
  };

  function submit() {
    const { input, errors: found } = basicsInput(draft);
    setErrors(found);
    if (!input) return;
    save.mutate(input, {
      onSuccess: (next) => {
        setDraft(draftFrom(next));
        setDone(true);
      },
    });
  }

  const text = (key: keyof typeof TEXT_LIMITS, label: string, hint: string, rows: number) => (
    <WorkspaceField label={label} hint={hint} error={errors[key]} wide>
      {(control) => <textarea {...control} className="admin-input" rows={rows} maxLength={TEXT_LIMITS[key]} value={draft[key]} onChange={(e) => set(key, e.target.value)} />}
    </WorkspaceField>
  );
  const years = (key: "years_dancing" | "years_teaching", label: string) => (
    <WorkspaceField label={label} hint="Optional. Leave empty if you prefer not to say." error={errors[key]}>
      {(control) => <input {...control} className="admin-input" inputMode="numeric" value={draft[key]} onChange={(e) => set(key, e.target.value)} />}
    </WorkspaceField>
  );

  return (
    <ProfileGroupForm
      id="profile-basics"
      title="Basics"
      description="Every field is optional. Empty fields stay off your public page."
      dirty={dirty}
      saving={save.isPending}
      saved={done}
      error={save.error}
      onSave={submit}
      onDirtyChange={onDirtyChange}
    >
      {text("introduction", "Introduction", "One or two sentences. Up to 300 characters.", 2)}
      {text("biography", "Biography", "Up to 5000 characters.", 6)}
      {text("philosophy", "Teaching philosophy", "Up to 1500 characters.", 3)}
      {years("years_dancing", "Years dancing")}
      {years("years_teaching", "Years teaching")}
    </ProfileGroupForm>
  );
}
