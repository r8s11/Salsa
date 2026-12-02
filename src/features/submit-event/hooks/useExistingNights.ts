import { useQuery } from "@tanstack/react-query";
import type { City } from "../../events/model/types";
import { fetchApprovedEventsBetween } from "../../events/api/eventsRepo";
import { canLookUpNights, findExistingNights, nightLookupWindow, type ExistingNight, type NightDraft } from "../model/existingNights";

export type ExistingNightsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; nights: ExistingNight[] };

/**
 * Public nights that may already be the one being posted. One request per
 * metro and date; title and venue edits re-filter the cached day locally.
 */
export function useExistingNights(draft: NightDraft): ExistingNightsState {
  const enabled = canLookUpNights(draft);
  const query = useQuery({
    queryKey: ["existing-nights", draft.city, draft.event_date],
    queryFn: () => {
      const { startISO, endISO } = nightLookupWindow(draft.city, draft.event_date);
      return fetchApprovedEventsBetween(draft.city as City, startISO, endISO);
    },
    enabled,
  });
  if (!enabled) return { status: "idle" };
  if (query.isPending) return { status: "loading" };
  if (query.isError) return { status: "error", retry: () => void query.refetch() };
  return { status: "ready", nights: findExistingNights(query.data, draft) };
}
