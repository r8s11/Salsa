import { useQuery } from "@tanstack/react-query";
import { fetchEventLineup } from "../api/eventCreditsRepo";

export function useEventLineup(eventId: string | undefined) {
  return useQuery({
    queryKey: ["event-lineup", eventId],
    queryFn: () => fetchEventLineup(eventId!),
    enabled: !!eventId,
  });
}
