import { useQuery } from "@tanstack/react-query";
import { listSavedInstructors } from "../api/instructorSavesRepo";
import type { SavedInstructor } from "../model";

export function useSavedInstructors(enabled = true) {
  return useQuery<SavedInstructor[]>({
    queryKey: ["saved-instructors"],
    queryFn: () => listSavedInstructors(),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}
