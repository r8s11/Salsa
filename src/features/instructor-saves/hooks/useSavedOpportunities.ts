import { useQuery } from "@tanstack/react-query";
import { fetchSavedOpportunities } from "../api/instructorSavesRepo";
import type { SavedOpportunity } from "../model";

export const SAVED_OPPORTUNITIES_KEY = "saved-opportunities";

/** Upcoming dated occurrences from the signed-in member's saved instructors. */
export function useSavedOpportunities(limit = 24, offset = 0) {
  return useQuery<SavedOpportunity[]>({
    queryKey: [SAVED_OPPORTUNITIES_KEY, limit, offset],
    queryFn: () => fetchSavedOpportunities(limit, offset),
    staleTime: 5 * 60 * 1000,
  });
}
