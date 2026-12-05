import { useProfilePreviewDraft } from "./profilePreviewDraft";
import { useState } from "react";
import { SOCIAL_NETWORKS, socialLink, type SocialNetwork } from "../../../entities/model/dj/socialLinks";
import { useSaveInstructorLinks } from "../../hooks/useInstructorMedia";
import type { InstructorMediaManage, ProfileSocialNetwork } from "../../model";
import WorkspaceField from "../WorkspaceField";
import ProfileGroupForm from "./ProfileGroupForm";

type EditorProps = { instructorId: string; media: InstructorMediaManage; onDirtyChange: (id: string, dirty: boolean) => void };

type Draft = Record<ProfileSocialNetwork, string>;
const EMPTY: Draft = { facebook: "", tiktok: "", youtube: "", soundcloud: "", mixcloud: "", spotify: "", apple_music: "", bandcamp: "" };
const draftFrom = (links: InstructorMediaManage["links"]): Draft => ({ ...EMPTY, ...links });

export default function ProfileLinksEditor({ instructorId, media, onDirtyChange }: EditorProps) {
  const save = useSaveInstructorLinks(instructorId);
  const saved = draftFrom(media.links);
  const [draft, setDraft] = useState<Draft>(saved);
  const [errors, setErrors] = useState<Partial<Record<ProfileSocialNetwork, string>>>({});
  const [done, setDone] = useState(false);
  const dirty = (Object.keys(EMPTY) as ProfileSocialNetwork[]).some((key) => draft[key].trim() !== saved[key].trim());
  useProfilePreviewDraft(() => ({
    links: Object.fromEntries(SOCIAL_NETWORKS.flatMap(({ key }) => {
      const url = socialLink(key, draft[key]);
      return url ? [[key, url]] : [];
    })),
  }));

  function submit() {
    const found: Partial<Record<ProfileSocialNetwork, string>> = {};
    const links: Partial<Record<ProfileSocialNetwork, string>> = {};
    for (const { key } of SOCIAL_NETWORKS) {
      const raw = draft[key].trim();
      if (!raw) continue;
      const canonical = socialLink(key as SocialNetwork, raw);
      if (!canonical) {
        found[key] = "Paste the full profile link on that site.";
        continue;
      }
      links[key] = canonical;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(links, {
      onSuccess: (next) => {
        setDraft(draftFrom(next));
        setDone(true);
      },
    });
  }

  return (
    <ProfileGroupForm
      id="profile-links"
      title="Links"
      description="Only full profile links on these networks. Anything else is left off."
      dirty={dirty}
      saving={save.isPending}
      saved={done}
      error={save.error}
      onSave={submit}
      onDirtyChange={onDirtyChange}
    >
      {SOCIAL_NETWORKS.map(({ key, label, example }) => (
        <WorkspaceField key={key} label={label} hint={example} error={errors[key]} wide>
          {(control) => (
            <input
              {...control}
              className="admin-input"
              inputMode="url"
              value={draft[key]}
              onChange={(e) => {
                setDone(false);
                setDraft((current) => ({ ...current, [key]: e.target.value }));
              }}
            />
          )}
        </WorkspaceField>
      ))}
    </ProfileGroupForm>
  );
}