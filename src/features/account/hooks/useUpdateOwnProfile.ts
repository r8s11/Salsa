import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateOwnProfile, type OwnProfileUpdate } from "../api/accountRepo";
import type { OwnProfile } from "../model/account";

export function useUpdateOwnProfile(userId: string | undefined) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (patch: OwnProfileUpdate) => updateOwnProfile(userId!, patch),
    onSuccess: (profile) => {
      if (!userId) return;
      queryClient.setQueryData<OwnProfile>(["profile", "mine", userId], (current) => {
        if (!current) return profile;
        const newerIdentity = current.username_version !== undefined &&
          (profile.username_version === undefined || current.username_version > profile.username_version);
        return newerIdentity
          ? { ...profile, username: current.username, username_version: current.username_version }
          : profile;
      });
    },
  });

  return {
    update: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
