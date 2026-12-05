import { createContext, useContext, useLayoutEffect } from "react";
import type { PublicInstructorProfile } from "../../../entities/model/professionalProfile";

type Reader = () => Partial<PublicInstructorProfile>;
export const ProfilePreviewDraft = createContext<Set<Reader> | null>(null);

/** Snapshot the editors' current drafts only when the owner opens or refreshes Preview. */
export function useProfilePreviewDraft(read: Reader) {
  const readers = useContext(ProfilePreviewDraft);
  useLayoutEffect(() => {
    readers?.add(read);
    return () => { readers?.delete(read); };
  }, [read, readers]);
}
