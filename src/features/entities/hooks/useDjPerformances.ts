import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchDjPerformances } from "../api/entitiesRepo";

export const DJ_PERFORMANCE_PAGE_SIZE = 8;

/** One page of a DJ's approved performances, read live from canonical event links. */
export function useDjPerformances(slug: string, scope: "upcoming" | "past", offset = 0) {
  return useQuery({
    queryKey: ["dj-performances", slug, scope, DJ_PERFORMANCE_PAGE_SIZE, offset],
    queryFn: () => fetchDjPerformances(slug, scope, DJ_PERFORMANCE_PAGE_SIZE, offset),
    enabled: Boolean(slug),
    placeholderData: keepPreviousData,
  });
}
