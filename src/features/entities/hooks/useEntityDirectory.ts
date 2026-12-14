import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useCity } from "../../../contexts/useCity";
import { fetchEntityDirectory } from "../api/entitiesRepo";
import type { PublicEntityKind } from "../model";
import type { TeachingAudience, TeachingCriteria, TeachingLevel, TeachingService } from "../model/teaching";

export const ENTITY_DIRECTORY_PAGE_SIZE = 24;

export type DirectorySearch = { query: string; city: string; borough?: string; kind?: PublicEntityKind; teaching?: TeachingCriteria };

export type TeachingCriterion = keyof TeachingCriteria | "query" | "city" | "kind" | "borough";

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
  school: "school",
  specialty: "specialty",
  language: "language",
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
    school: value("school"),
    specialty: value("specialty"),
    language: value("language"),
  };
}

function writeParams(params: URLSearchParams, routeKind: PublicEntityKind | undefined, search: DirectorySearch): URLSearchParams {
  const next = new URLSearchParams(params);
  if (search.query) next.set("q", search.query); else next.delete("q");
  // An empty city is an explicit "all cities", distinct from the remembered metro.
  next.set("city", search.city);
  if (search.borough) next.set("borough", search.borough); else next.delete("borough");
  // On the cross-kind /discover page the kind travels in the URL so a search
  // survives Back, refresh, and sharing. Typed pages keep kind in their route.
  if (!routeKind) {
    if (search.kind) next.set("kind", search.kind); else next.delete("kind");
  }
  for (const [key, name] of Object.entries(PARAM) as [keyof TeachingCriteria, string][]) {
    const value = search.teaching?.[key];
    if (value === true) next.set(name, "1");
    else if (typeof value === "string" && value) next.set(name, value);
    else next.delete(name);
  }
  return next;
}

export function useEntityDirectory(kind?: PublicEntityKind) {
  const { city: appCity } = useCity();
  const [params, setParams] = useSearchParams();
  const requestedCity = params.get("city");
  const routeKind = kind;
  const urlKind = params.get("kind") as PublicEntityKind | undefined;
  const resolvedKind = routeKind ?? urlKind;
  const defaultCity = requestedCity ?? appCity ?? "";
  const defaultBorough = params.get("borough") || undefined;
  const search: DirectorySearch = {
    query: params.get("q") ?? "",
    city: defaultCity,
    borough: defaultBorough,
    kind: resolvedKind,
    teaching: resolvedKind === "instructor" ? readTeaching(params) : undefined,
  };
  // The page is in the URL (`from`), like the DJ directory: a page is then a
  // real link a crawler can follow, not a button that needs JavaScript.
  const offset = Math.max(0, Math.trunc(Number(params.get("from")) || 0));
  const limit = ENTITY_DIRECTORY_PAGE_SIZE;
  const setOffset = (next: number) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next > 0) updated.set("from", String(next));
      else updated.delete("from");
      return updated;
    });
  const teachingSet = Object.values(search.teaching ?? {}).some(
    (value) => value === true || (typeof value === "string" && Boolean(value)),
  );
  // The cross-kind hub stays open while browsing; only an explicit choice
  // (query, city, borough, teaching criteria, or a route kind) shows results.
  const active = Boolean(routeKind) || params.has("city") || Boolean(params.get("q")) || Boolean(params.get("borough")) || teachingSet;
  const { data = [], isPending, error, refetch } = useQuery({
    queryKey: ["public-entity-directory", search.kind ?? null, search.query, search.city || null, search.borough || null, search.teaching ?? null, limit, offset],
    queryFn: () => fetchEntityDirectory({ ...search, limit, offset }),
    // An "All kinds" search renders per-kind sections that fetch on their own.
    enabled: active && Boolean(search.kind),
  });

  function submitSearch(next: DirectorySearch) {
    // A new search starts at page 1; the old offset would skip its results.
    const written = writeParams(params, routeKind, { ...next, kind: routeKind ? undefined : next.kind ?? resolvedKind });
    written.delete("from");
    setParams(written);
  }

  return {
    defaultCity,
    defaultBorough,
    active,
    search,
    /** Changes whenever the URL-held search changes, so the form can re-seed itself. */
    searchKey: params.toString(),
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
      else if (criterion === "borough") submitSearch({ ...search, borough: "" });
      else if (criterion === "kind") submitSearch({ ...search, kind: undefined });
      else {
        const teaching: TeachingCriteria = { ...search.teaching, [criterion]: undefined };
        if (criterion === "date") teaching.time = undefined;
        submitSearch({ ...search, teaching });
      }
    },
    clearSearch() {
      const next = new URLSearchParams(params);
      next.delete("q");
      next.delete("city");
      next.delete("borough");
      if (!routeKind) next.delete("kind");
      for (const name of Object.values(PARAM)) next.delete(name);
      next.delete("from");
      setParams(next, { replace: true });
    },
  };
}

export type EntityDirectory = ReturnType<typeof useEntityDirectory>;
