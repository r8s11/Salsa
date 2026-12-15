import { useQuery } from "@tanstack/react-query";
import { fetchEntityDirectory } from "../../entities/api/entitiesRepo";
import type { PublicEntityRef } from "../../entities/model";

/**
 * The entity kinds a city landing page may show, in reading order. Events are
 * not here: the page already lists them.
 */
export const LANDING_ENTITY_KINDS = ["school", "instructor", "dj", "venue", "organizer", "artist"] as const;

export type LandingEntityKind = (typeof LANDING_ENTITY_KINDS)[number];
export type LandingEntities = Partial<Record<LandingEntityKind, PublicEntityRef[]>>;

const PER_KIND = 4;

/**
 * A few approved entities per kind for one metro, read from the same public
 * directory the Discover pages use (so moderation and RLS are unchanged).
 * A kind with no approved entity is simply absent, which is how the section
 * keeps an unwritten city from becoming a thin page.
 */
export type LandingEntitiesResult = {
  data: LandingEntities | undefined;
  isLoading: boolean;
  error: Error | null;
};

export function useLandingEntities(city: string | null): LandingEntitiesResult {
  return useQuery({
    queryKey: ["landing-entities", city],
    enabled: Boolean(city),
    retry: false,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<LandingEntities> => {
      const results = await Promise.all(
        LANDING_ENTITY_KINDS.map(async (kind) => {
          const rows = await fetchEntityDirectory({ kind, city: city ?? undefined, limit: PER_KIND, offset: 0 });
          return [kind, rows] as const;
        })
      );
      const present: LandingEntities = {};
      for (const [kind, rows] of results) if (rows.length > 0) present[kind] = rows;
      return present;
    },
  }) as LandingEntitiesResult;
}
