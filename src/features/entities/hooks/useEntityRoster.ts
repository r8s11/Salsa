import { useQuery } from "@tanstack/react-query";
import { fetchEntityRoster } from "../api/entitiesRepo";
import type { EntityRosterKind } from "../model/schoolOffers";

const ENTITY_ROSTER_KEY = "entity-roster";

/** Confirmed current appointments for one school or instructor listing. */
export function useEntityRoster(kind: EntityRosterKind, slug: string) {
  return useQuery({
    queryKey: [ENTITY_ROSTER_KEY, kind, slug],
    queryFn: () => fetchEntityRoster(kind, slug),
    enabled: Boolean(slug),
  });
}
