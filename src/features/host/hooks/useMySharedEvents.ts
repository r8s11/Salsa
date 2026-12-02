import { useQuery } from "@tanstack/react-query";
import { fetchMySharedEvents } from "../api/eventEditorsRepo";

/** Events the signed-in member edits as a granted editor, not as their poster. */
export function useMySharedEvents(userId: string | undefined) {
  return useQuery({
    queryKey: ["shared-events", "mine", userId],
    queryFn: fetchMySharedEvents,
    enabled: !!userId,
  });
}
