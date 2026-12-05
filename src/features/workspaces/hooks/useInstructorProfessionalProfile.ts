import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchInstructorProfileManage,
  saveInstructorProfileBasics,
  saveInstructorProfileSelections,
  saveInstructorProfileTraining,
} from "../api/workspacesRepo";
import type {
  InstructorProfileManage,
  ManagedInstructorProfile,
  ProfileBasicsInput,
  ProfileEntry,
  ProfileSelectionsInput,
} from "../model";

export const MANAGE_PROFILE_KEY = "instructor-profile-manage";
export const PUBLIC_PROFILE_KEY = "instructor-profile";

export function useManageInstructorProfile(instructorId: string) {
  return useQuery({
    queryKey: [MANAGE_PROFILE_KEY, instructorId],
    queryFn: () => fetchInstructorProfileManage(instructorId),
    retry: false,
  });
}

/** Each group save stores the server's result, so the other groups keep their drafts. */
function useGroupSave<T>(instructorId: string, save: (input: T) => Promise<ManagedInstructorProfile>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: (profile) => {
      queryClient.setQueryData<InstructorProfileManage>([MANAGE_PROFILE_KEY, instructorId], (current) =>
        current ? { ...current, profile } : current
      );
      return queryClient.invalidateQueries({ queryKey: [PUBLIC_PROFILE_KEY] });
    },
  });
}

export function useSaveProfileBasics(instructorId: string) {
  return useGroupSave(instructorId, (input: ProfileBasicsInput) => saveInstructorProfileBasics(instructorId, input));
}

export function useSaveProfileSelections(instructorId: string) {
  return useGroupSave(instructorId, (input: ProfileSelectionsInput) => saveInstructorProfileSelections(instructorId, input));
}

export function useSaveProfileTraining(instructorId: string) {
  return useGroupSave(instructorId, (entries: ProfileEntry[]) => saveInstructorProfileTraining(instructorId, entries));
}
