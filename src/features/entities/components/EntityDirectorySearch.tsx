import { LayoutGrid } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { ENTITY_GLYPHS } from "../entityGlyphs";
import { useState, type FormEvent } from "react";
import { fetchEntityDirectory } from "../entitiesRepo";
import { useMetros } from "../../metros/hooks/useMetros";
import { NYC_SUBLOCATIONS } from "../../metros/model/sublocation";
import type { DirectorySearch } from "../hooks/useEntityDirectory";
import { ENTITY_LABELS, PUBLIC_ENTITY_KINDS, type PublicEntityKind } from "../model";

/** The most-searched types; the rest sit behind "More types" so they don't fill a phone screen. */
const PRIMARY_KINDS: (PublicEntityKind | "")[] = ["", "event", "school", "venue", "instructor"];
const MORE_KINDS = PUBLIC_ENTITY_KINDS.filter((entityKind) => !PRIMARY_KINDS.includes(entityKind));

type Props = {
  kind?: PublicEntityKind;
  /** Restores the fields when the form remounts after a search changed outside it. */
  initial?: DirectorySearch;
  onSearch: (search: DirectorySearch) => void;
  /** Discover hub: fires as soon as a type chip is chosen, before Search. */
  onKindChange?: (kind: PublicEntityKind | "") => void;
};

export function EntityDirectorySearch({ kind, initial, onSearch, onKindChange }: Props) {
  const [draftQuery, setDraftQuery] = useState(initial?.query ?? "");
  const [draftCity, setDraftCity] = useState(initial?.city ?? "");
  const [draftBorough, setDraftBorough] = useState(initial?.borough ?? "");
  const [draftKind, setDraftKind] = useState<PublicEntityKind | "">(kind ?? initial?.kind ?? "");
  const { metros } = useMetros();
  // Discover hub only: a typed directory page keeps every metro. One single-row probe per
  // metro, because the directory RPC has no per-city counts.
  const selectedKind = kind ? "" : draftKind;
  const { data: citiesWithKind } = useQuery({
    queryKey: ["public-entity-directory-cities", selectedKind, metros.map((metro) => metro.slug)],
    queryFn: async () => {
      const hits = await Promise.all(
        metros.map((metro) => fetchEntityDirectory({ kind: selectedKind || undefined, city: metro.slug, limit: 1, offset: 0 })),
      );
      return new Set(metros.filter((_, index) => hits[index].length > 0).map((metro) => metro.slug));
    },
    enabled: Boolean(selectedKind) && metros.length > 0,
    staleTime: 5 * 60_000,
  });
  // Until the lookup answers (or if it fails), every metro stays available.
  const cityOptions = selectedKind && citiesWithKind ? metros.filter((metro) => citiesWithKind.has(metro.slug)) : metros;
  const city = metros.length === 0 || cityOptions.some((metro) => metro.slug === draftCity) ? draftCity : "";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch({ query: draftQuery.trim(), city, borough: draftKind === "school" && city === "new-york-city" ? draftBorough : "", kind: draftKind || undefined });
  }

  function chip(value: PublicEntityKind | "") {
    const label = value ? ENTITY_LABELS[value] : "All kinds";
    const Glyph = value ? ENTITY_GLYPHS[value] : LayoutGrid;
    return (
      <label key={value} className="ss-chip" title={label}>
        <input type="radio" name="entity-kind" value={value} checked={draftKind === value} onChange={() => { setDraftKind(value); onKindChange?.(value); }} />
        <Glyph size={16} aria-hidden="true" />
        <span>{label}</span>
      </label>
    );
  }

  return (
    <form className={kind ? "entity-directory__search" : "entity-directory__search entity-directory__search--typed"} role="search" onSubmit={submit}>
      {!kind && (
        <fieldset className={draftKind ? "ss-kinds ss-kinds--compact" : "ss-kinds"}>
          <legend className="ss-sr">Type</legend>
          {PRIMARY_KINDS.map(chip)}
          {/* Stays open while one of its kinds is chosen, so the checked chip is never hidden. */}
          <details className="ss-more" open={MORE_KINDS.includes(draftKind as PublicEntityKind) || undefined}>
            <summary className="ss-chip">More types</summary>
            {MORE_KINDS.map(chip)}
          </details>
        </fieldset>
      )}
      <label>
        <span>Search</span>
        <input
          type="search"
          aria-label="Search"
          value={draftQuery}
          onChange={(event) => setDraftQuery(event.target.value)}
          placeholder="Name or description"
        />
      </label>
      <label>
        <span>Metropolitan area</span>
        <select aria-label="Metropolitan area" value={city} onChange={(event) => { setDraftCity(event.target.value); setDraftBorough(""); }}>
          <option value="">All cities</option>
          {cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
        </select>
      </label>
      {(kind === "school" || (!kind && draftKind === "school")) && city === "new-york-city" && (
        <label>
          <span>NYC borough</span>
          <select aria-label="NYC borough" value={draftBorough} onChange={(event) => setDraftBorough(event.target.value)}>
            <option value="">All NYC boroughs</option>
            {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
          </select>
        </label>
      )}
      <button type="submit" className="ui-button ui-button--primary">Search</button>
    </form>
  );
}
