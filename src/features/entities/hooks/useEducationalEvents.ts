import { useQuery } from "@tanstack/react-query";
import { fetchEducationalEvents } from "../api/entitiesRepo";

export const EDUCATIONAL_EVENTS_KEY = "public-educational-events";

/** Approved teaching occurrences of one instructor listing, by listing id. */
export function useEducationalEvents(instructorId: string | null | undefined) {
  return useQuery({
    queryKey: [EDUCATIONAL_EVENTS_KEY, instructorId],
    queryFn: () => fetchEducationalEvents(instructorId ?? ""),
    enabled: Boolean(instructorId),
  });
}
