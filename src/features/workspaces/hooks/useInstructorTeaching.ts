import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { INSTRUCTOR_TEACHING_KEY } from "../../entities/hooks/useInstructorTeaching";
import type { TeachingIntake, TeachingWindow } from "../../entities/model/teaching";
import {
  deleteInstructorOffer,
  fetchInstructorTeaching,
  saveInstructorHours,
  saveInstructorOffer,
  setInstructorIntake,
} from "../api/workspacesRepo";
import type { TeachingOfferInput } from "../model";

export const MANAGE_TEACHING_KEY = "instructor-teaching-manage";

export function useManageInstructorTeaching(instructorId: string) {
  return useQuery({
    queryKey: [MANAGE_TEACHING_KEY, instructorId],
    queryFn: () => fetchInstructorTeaching(instructorId),
    retry: false,
  });
}

/** Every write refreshes the team view and the public profile. */
function useRefresh(instructorId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [MANAGE_TEACHING_KEY, instructorId] }),
      queryClient.invalidateQueries({ queryKey: [INSTRUCTOR_TEACHING_KEY] }),
    ]);
}

export function useSaveInstructorOffer(instructorId: string) {
  const refresh = useRefresh(instructorId);
  return useMutation({
    mutationFn: ({ offerId, input }: { offerId: string | null; input: TeachingOfferInput }) =>
      saveInstructorOffer(instructorId, offerId, input),
    onSuccess: () => refresh(),
  });
}

export function useDeleteInstructorOffer(instructorId: string) {
  const refresh = useRefresh(instructorId);
  return useMutation({
    mutationFn: (offerId: string) => deleteInstructorOffer(instructorId, offerId),
    onSuccess: () => refresh(),
  });
}

export function useSaveInstructorHours(instructorId: string) {
  const refresh = useRefresh(instructorId);
  return useMutation({
    mutationFn: ({ timeZone, windows }: { timeZone: string | null; windows: TeachingWindow[] }) =>
      saveInstructorHours(instructorId, timeZone, windows),
    onSuccess: () => refresh(),
  });
}

export function useSetInstructorIntake(instructorId: string) {
  const refresh = useRefresh(instructorId);
  return useMutation({
    mutationFn: (intake: TeachingIntake) => setInstructorIntake(instructorId, intake),
    onSuccess: () => refresh(),
  });
}
