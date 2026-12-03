import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useCity } from "../../../contexts/useCity";
import { fetchEntityDirectory } from "../api/entitiesRepo";
import type { PublicEntityKind } from "../model";
import type { TeachingAudience, TeachingCriteria, TeachingLevel, TeachingService } from "../model/teaching";

export const ENTITY_DIRECTORY_PAGE_SIZE = 24;

export type DirectorySearch = { query: string; city: string; borough?: string; kind?: PublicEntityKind; teaching?: TeachingCriteria };

export type TeachingCriterion = keyof TeachingCriteria | "query" | "city";

/** URL names for instructor criteria, so a search survives opening a profile and coming back. */
const PARAM: Record<keyof TeachingCriteria, string> = {
  service: "service",
  style: "style",
  level: "level",
  audience: "lesson",
  delivery: "format",
  accepting: "accepting",
  date: "date",
  time: "time",
};

function readTeaching(params: URLSearchParams): TeachingCriteria {
  const value = (key: keyof TeachingCriteria) => params.get(PARAM[key]) || undefined;
  const date = value("date");
  return {
    service: value("service") as TeachingService | undefined,
    style: value("style"),
    level: value("level") as TeachingLevel | undefined,
    audience: value("audience") as TeachingAudience | undefined,
    delivery: value("delivery") as TeachingCriteria["delivery"],
    accepting: params.get(PARAM.accepting) === "1" || undefined,
    date,
    time: date ? value("time") : undefined,
  };
}

function writeParams(search: DirectorySearch): URLSearchParams {
  const next = new URLSearchParams();
  if (search.query) next.set("q", search.query);
  // An empty city is an explicit "all cities", distinct from the remembered metro.
  next.set("city", search.city);
  for (const [key, name] of Object.entries(PARAM) as [keyof TeachingCriteria, string][]) {
    const value = search.teaching?.[key];
    if (value === true) next.set(name, "1");
    else if (typeof value === "string" && value) next.set(name, value);
  }
  return next;
}

export function useEntityDirectory(kind?: PublicEntityKind) {
  const { city } = useCity();
  const [params, setParams] = useSearchParams();
  const requestedCity = params.get("city");
  const [submitted, setSubmitted] = useState<DirectorySearch | null>(null);
  const defaultCity = requestedCity ?? city ?? "";
  // The instructor directory keeps its whole search in the URL; other kinds keep it in state.
  const inUrl = kind === "instructor";
  const search: DirectorySearch = inUrl
    ? { query: params.get("q") ?? "", city: defaultCity, kind, teaching: readTeaching(params) }
    : submitted ?? { query: "", city: defaultCity, kind };
  const [offset, setOffset] = useState(0);
  const limit = ENTITY_DIRECTORY_PAGE_SIZE;
  const active = Boolean(kind) || submitted !== null || requestedCity !== null;
  const { data = [], isPending, error, refetch } = useQuery({
    queryKey: ["public-entity-directory", search.kind ?? null, search.query, search.city || null, search.borough || null, search.teaching ?? null, limit, offset],
    queryFn: () => fetchEntityDirectory({ ...search, limit, offset }),
    // An "All kinds" search renders per-kind sections that fetch on their own.
    enabled: active && Boolean(search.kind),
  });

  function submitSearch(next: DirectorySearch) {
    if (inUrl) setParams(writeParams(next));
    else setSubmitted(next);
    setOffset(0);
  }

  return {
    defaultCity,
    active,
    search,
    /** Changes whenever the URL-held search changes, so the form can re-seed itself. */
    searchKey: inUrl ? params.toString() : "",
    entities: data,
    isPending,
    error,
    offset,
    pageSize: limit,
    retry: () => void refetch(),
    setOffset,
    submitSearch,
    /** Drops one criterion and keeps every other one. */
    removeCriterion(criterion: TeachingCriterion) {
      if (criterion === "query") submitSearch({ ...search, query: "" });
      else if (criterion === "city") submitSearch({ ...search, city: "" });
      else {
        const teaching: TeachingCriteria = { ...search.teaching, [criterion]: undefined };
        if (criterion === "date") teaching.time = undefined;
        submitSearch({ ...search, teaching });
      }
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
