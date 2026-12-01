import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useCity } from "../../../contexts/useCity";
import { fetchEntityDirectory } from "../entitiesRepo";
import type { PublicEntityKind } from "../model";

export const ENTITY_DIRECTORY_PAGE_SIZE = 24;

export type DirectorySearch = { query: string; city: string; borough?: string; kind?: PublicEntityKind };

export function useEntityDirectory(kind?: PublicEntityKind) {
  const { city } = useCity();
  const [params, setParams] = useSearchParams();
  const requestedCity = params.get("city");
  const [submitted, setSubmitted] = useState<DirectorySearch | null>(null);
  const defaultCity = requestedCity ?? city ?? "";
  const search = submitted ?? { query: "", city: defaultCity, kind };
  const [offset, setOffset] = useState(0);
  const limit = ENTITY_DIRECTORY_PAGE_SIZE;
  const active = Boolean(kind) || submitted !== null || requestedCity !== null;
  const { data = [], isPending, error, refetch } = useQuery({
    queryKey: ["public-entity-directory", search.kind ?? null, search.query, search.city || null, search.borough || null, limit, offset],
    queryFn: () => fetchEntityDirectory({ ...search, limit, offset }),
    // An "All kinds" search renders per-kind sections that fetch on their own.
    enabled: active && Boolean(search.kind),
  });

  return {
    defaultCity,
    active,
    search,
    entities: data,
    isPending,
    error,
    offset,
    pageSize: limit,
    retry: () => void refetch(),
    setOffset,
    submitSearch(next: DirectorySearch) {
      setSubmitted(next);
      setOffset(0);
    },
    clearSearch() {
      setSubmitted(null);
      if (requestedCity !== null) {
        const next = new URLSearchParams(params);
        next.delete("city");
        setParams(next, { replace: true });
      }
      setOffset(0);
    },
  };
}

export type EntityDirectory = ReturnType<typeof useEntityDirectory>;
