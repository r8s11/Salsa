import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchOwnProfile } from "../api/accountRepo";
import type { OwnProfile } from "../model/account";

/**
 * True when a fetched profile carries an older username revision than the
 * cached one. A read that started before a confirmed rename can resolve after
 * it; that payload must not restore the previous address.
 */
export function isOlderIdentity(
  fetched: OwnProfile | null,
  cached: OwnProfile | null | undefined
): boolean {
  if (!fetched || !cached) return false;
  if (fetched.username_version === undefined || cached.username_version === undefined) return false;
  return fetched.username_version < cached.username_version;
}

export function useOwnProfile(userId: string | undefined) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["profile", "mine", userId],
    queryFn: async () => {
      const fetched = await fetchOwnProfile(userId!);
      const cached = queryClient.getQueryData<OwnProfile | null>(["profile", "mine", userId]);
      return isOlderIdentity(fetched, cached) ? (cached ?? null) : fetched;
    },
    enabled: !!userId,
  });

  return {
    profile: query.data ?? null,
    isLoading: query.isPending && !!userId,
    error: query.error?.message ?? null,
    refetch: query.refetch,
  };
}
