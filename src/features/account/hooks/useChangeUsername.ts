import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { changeOwnUsername } from "../api/accountRepo";
import type { OwnProfile } from "../model/account";

export function useChangeUsername(userId: string | undefined) {
  const queryClient = useQueryClient();

  return useCallback(async (username: string, expectedVersion: number | undefined) => {
    if (!userId) throw new Error("Sign in to change your username.");
    const confirmed = await changeOwnUsername(username, expectedVersion);
    queryClient.setQueryData<OwnProfile>(["profile", "mine", userId], (profile) => {
      if (!profile || (profile.username_version ?? -1) > confirmed.username_version) return profile;
      return { ...profile, ...confirmed };
    });
    void queryClient.invalidateQueries({ queryKey: ["public-member-profile"] });
    void queryClient.invalidateQueries({ queryKey: ["member-friend-state"] });
    void queryClient.invalidateQueries({ queryKey: ["member-friend-requests"] });
    return confirmed;
  }, [queryClient, userId]);
}
