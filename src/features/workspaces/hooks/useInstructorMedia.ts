import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchInstructorMedia,
  saveInstructorGallery,
  saveInstructorLinks,
  saveInstructorVideos,
} from "../api/workspacesRepo";
import type {
  InstructorMediaManage,
  ProfileGalleryPhoto,
  ProfileSocialNetwork,
  ProfileVideo,
} from "../model";

export const MANAGE_MEDIA_KEY = "instructor-media-manage";

export function useManageInstructorMedia(instructorId: string) {
  return useQuery({
    queryKey: [MANAGE_MEDIA_KEY, instructorId],
    queryFn: () => fetchInstructorMedia(instructorId),
    retry: false,
  });
}

/** Each group save stores the server's result, so the other groups keep their drafts. */
function useGroupSave<T, R>(instructorId: string, save: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: (result) => {
      queryClient.setQueryData<InstructorMediaManage>([MANAGE_MEDIA_KEY, instructorId], (current) =>
        current ? { ...current, ...(result as object) } : current
      );
      return queryClient.invalidateQueries({ queryKey: ["instructor-profile"] });
    },
  });
}

export function useSaveInstructorGallery(instructorId: string) {
  return useGroupSave(instructorId, (photos: ProfileGalleryPhoto[]) => saveInstructorGallery(instructorId, photos));
}

export function useSaveInstructorVideos(instructorId: string) {
  return useGroupSave(instructorId, (videos: ProfileVideo[]) => saveInstructorVideos(instructorId, videos));
}

export function useSaveInstructorLinks(instructorId: string) {
  return useGroupSave(instructorId, (links: Partial<Record<ProfileSocialNetwork, string>>) => saveInstructorLinks(instructorId, links));
}