import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addSeriesMemberByEmail,
  fetchSeriesTeam,
  saveSeriesMember,
} from "../api/workspacesRepo";
import type { EntityMemberRole, SeriesTeam } from "../model";

export const SERIES_TEAM_KEY = "series-team";

/** One series team read; every series workspace page shares the cache entry. */
export function useSeriesTeam(id: string) {
  return useQuery({
    queryKey: [SERIES_TEAM_KEY, id],
    queryFn: () => fetchSeriesTeam(id),
    enabled: id.length > 0,
    refetchOnMount: "always",
    retry: false,
  });
}

/** Team changes; the read and the membership list both refresh on success. */
export function useSeriesTeamActions(id: string) {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: [SERIES_TEAM_KEY, id] });
    void queryClient.invalidateQueries({ queryKey: ["my-entity-memberships"] });
  };
  return {
    save: useMutation({
      mutationFn: (input: { principalKind: "user" | "entity"; principalId: string; role: EntityMemberRole; remove?: boolean }) =>
        saveSeriesMember(id, input.principalKind, input.principalId, input.role, input.remove ?? false),
      onSuccess: refresh,
    }),
    addByEmail: useMutation({
      mutationFn: (input: { email: string; role: EntityMemberRole }) =>
        addSeriesMemberByEmail(id, input.email, input.role),
      onSuccess: refresh,
    }),
  };
}

export type { SeriesTeam };
