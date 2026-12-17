import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../contexts/useAuth";
import { fetchMyMemberConnections, setMemberConnection } from "../api/workspacesRepo";
import { supabase } from "../../../lib/supabase";
import type { MemberConnectionKind, ProfileGalleryPhoto } from "../model";

export const MY_MEMBER_CONNECTIONS_KEY = "my-member-connections";
/** Prefix of every cached public member payload, by username. */
export const PUBLIC_MEMBER_PROFILE_KEY = "public-member-profile";
export const MY_GALLERY_KEY = "my-gallery";

/** The signed-in member's own connections. Anonymous visitors never query. */
export function useMyMemberConnections() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [MY_MEMBER_CONNECTIONS_KEY, user?.id ?? "anonymous"],
    queryFn: fetchMyMemberConnections,
    enabled: user !== null,
    staleTime: 30_000,
  });
}

/**
 * Connect or disconnect one listing. On success, both the member's own list
 * and every cached public member page are invalidated: the public page must
 * never show a stale connection.
 */
export function useSetMemberConnection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { kind: MemberConnectionKind; id: string; connected: boolean }) =>
      setMemberConnection(input.kind, input.id, input.connected),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [MY_MEMBER_CONNECTIONS_KEY, user?.id ?? "anonymous"] }),
        queryClient.invalidateQueries({ queryKey: [PUBLIC_MEMBER_PROFILE_KEY] }),
      ]),
  });
}

/** The caller's own gallery rows, through the owner-select policy. */
export function useMyGallery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [MY_GALLERY_KEY, user?.id ?? "anonymous"],
    queryFn: async (): Promise<ProfileGalleryPhoto[]> => {
      const { data, error } = await supabase
        .from("profile_gallery_photos")
        .select("url, alt, position")
        .order("position");
      if (error) throw new Error(error.message);
      return (data as ProfileGalleryPhoto[] | null) ?? [];
    },
    enabled: user !== null,
  });
}

/** Replace the owner's gallery rows; the storage objects are handled by the caller. */
export function useSaveGallery() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photos: ProfileGalleryPhoto[]) => {
      const { data, error } = await supabase.rpc("profile_gallery_save", {
        p_photos: photos.map(({ url, alt, position }) => ({ url, alt, position })),
      });
      if (error) throw new Error(error.message);
      return data as ProfileGalleryPhoto[];
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [MY_GALLERY_KEY, user?.id ?? "anonymous"] }),
        queryClient.invalidateQueries({ queryKey: [PUBLIC_MEMBER_PROFILE_KEY] }),
      ]),
  });
}
