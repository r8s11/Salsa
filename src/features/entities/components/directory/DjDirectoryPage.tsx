import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BadgeCheck, UserRound } from "lucide-react";
import routeMeta from "../../../../shared/seo/routeMeta.json";
import { useDocumentMeta } from "../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../utils/seo";
import { useMetros } from "../../../metros/hooks/useMetros";
import { NYC_SUBLOCATIONS, subLocationLabel } from "../../../metros/model/sublocation";
import { useDanceStyleOptions } from "../../../workspaces/hooks/useDanceStyleOptions";
import { fetchDjDirectory, type DjDirectoryParams } from "../../api/entitiesRepo";
import { formatPerformanceWhen, performancePlace, performanceWhen } from "../../model/dj/djPerformances";
import { entityHref, type DjDirectoryItem } from "../../model";
import { DirectoryChoice, DirectorySelect, EntityDirectoryFooterLinks, EntityDirectoryIntro, EntityDirectoryPagination, EntityDirectoryResultsRegion, EntityDirectoryState } from "./EntityDirectoryState";
import { LiquidMetalBorder } from "../../../../components/ui/LiquidMetalBorder";
import "./EntityDirectoryPage.css";
import "./DjDirectoryPage.css";

const PAGE_SIZE = 24;
const NYC = "new-york-city";

function readParams(params: URLSearchParams): DjDirectoryParams {
  const claimed = params.get("claimed");
  const metro = params.get("metro") ?? "";
  return {
    query: params.get("q") ?? "",
    metro,
    borough: metro === NYC ? (NYC_SUBLOCATIONS.find((item) => item.slug === params.get("borough"))?.slug ?? "") : "",
    genre: params.get("genre") ?? "",
    upcoming: params.get("upcoming") === "1",
    claimed: claimed === "claimed" || claimed === "unclaimed" ? claimed : "",
  };
}

function DjCard({ dj, metroName }: { dj: DjDirectoryItem; metroName: string | null }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const next = dj.next_gig ? performanceWhen(dj.next_gig, "upcoming") : null;
  const where = [subLocationLabel(dj.borough), metroName ?? dj.city].filter(Boolean).join(", ");
  return (
    <Link className="dj-card" to={entityHref(dj)}>
      <span className="dj-card__photo">
        {dj.image_url && !photoFailed ? <img src={dj.image_url} alt="" loading="lazy" onError={() => setPhotoFailed(true)} /> : <UserRound size={32} aria-hidden="true" />}
      </span>
      <span className="dj-card__copy">
        <h2 className="dj-card__name">{dj.display_name ?? dj.name}</h2>
        {dj.display_name && dj.display_name !== dj.name && <span className="dj-card__aka">{dj.name}</span>}
        {where && <span className="dj-card__where">{where}</span>}
        {dj.claimed && <span className="dj-card__claimed"><BadgeCheck size={14} aria-hidden="true" /> Managed by the DJ</span>}
        {dj.genres.length > 0 && <span className="dj-card__genres">{dj.genres.join(" · ")}</span>}
        {dj.next_gig && next && (
          <span className="dj-card__next">
            <strong>Next: {formatPerformanceWhen(next, "upcoming").line}</strong>
            <span>{dj.next_gig.title} · {performancePlace(dj.next_gig)}</span>
          </span>
        )}
      </span>
    </Link>
  );
}

/** Public DJ discovery: canonical profiles filtered by geography, genre, gigs and ownership. */
export default function DjDirectoryPage() {
  const [params, setParams] = useSearchParams();
  const search = readParams(params);
  const offset = Math.max(0, Math.trunc(Number(params.get("from")) || 0));
  const [draft, setDraft] = useState(search);
  const [queryFocused, setQueryFocused] = useState(false);
  const { metros } = useMetros();
  const styles = useDanceStyleOptions();
  const metroNames = new Map(metros.map((metro) => [metro.slug, metro.name]));
  const results = useQuery({
    queryKey: ["dj-directory", search, offset],
    queryFn: () => fetchDjDirectory(search, PAGE_SIZE, offset),
    placeholderData: keepPreviousData,
  });

  const metroName = search.metro ? metroNames.get(search.metro) : null;
  useDocumentMeta({
    title: metroName ? `DJs in ${metroName}` : "DJ directory",
    description: routeMeta.directories.find((entry) => entry.kind === "dj")?.description
      ?? "Explore salsa and bachata DJs on Salsa Segura.",
    canonical: canonicalUrl(search.metro ? `/djs?metro=${encodeURIComponent(search.metro)}` : "/djs"),
    robots: "index, follow",
  });

  function apply(next: DjDirectoryParams, from = 0) {
    const query = new URLSearchParams();
    if (next.query.trim()) query.set("q", next.query.trim());
    if (next.metro) query.set("metro", next.metro);
    if (next.metro === NYC && next.borough) query.set("borough", next.borough);
    if (next.genre) query.set("genre", next.genre);
    if (next.upcoming) query.set("upcoming", "1");
    if (next.claimed) query.set("claimed", next.claimed);
    if (from > 0) query.set("from", String(from));
    setParams(query);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply(draft);
  }

  const data = results.data;
  const total = data?.total ?? 0;
  const items = data?.items ?? [];
  const field = <K extends keyof DjDirectoryParams>(key: K, value: DjDirectoryParams[K]) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <section className="entity-directory dj-directory" aria-labelledby="dj-directory-title">
      <EntityDirectoryIntro id="dj-directory-title" title={metroName ? `DJs in ${metroName}` : "DJ directory"}>
        The DJs behind salsa and bachata nights. See where they play next, where they hold residencies, and how to book them.
      </EntityDirectoryIntro>

      <search>
        <form className="dj-directory__filters" aria-label="Filter DJs" onSubmit={submit}>
          <label className="dj-directory__query">
            <span>Search</span>
            <div
              className="dj-directory__query-field"
              onFocus={() => setQueryFocused(true)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setQueryFocused(false);
              }}
            >
              <LiquidMetalBorder active={queryFocused} />
              <input type="search" name="q" value={draft.query} maxLength={100} autoComplete="off" onChange={(event) => field("query", event.target.value)} placeholder="Name or specialty" />
            </div>
          </label>
          <DirectorySelect label="Metropolitan area" name="metro" value={draft.metro} all="All cities"
            onChange={(value) => setDraft((current) => ({ ...current, metro: value, borough: "" }))}>
            {metros.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
          </DirectorySelect>
          {draft.metro === NYC && (
            <DirectorySelect label="NYC borough" name="borough" value={draft.borough} all="All boroughs" onChange={(value) => field("borough", value)}>
              {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
            </DirectorySelect>
          )}
          <DirectorySelect label="Genre" name="genre" value={draft.genre} all="All genres" onChange={(value) => field("genre", value)}>
            {(styles.data ?? []).map((style) => <option key={style.slug} value={style.slug}>{style.name}</option>)}
          </DirectorySelect>
          <fieldset className="dj-directory__claimed">
            <legend>Profile</legend>
            {([["", "Any"], ["claimed", "Managed by the DJ"], ["unclaimed", "Not yet claimed"]] as const).map(([value, label]) => (
              <DirectoryChoice key={value || "any"} name="claimed" value={value} checked={draft.claimed === value} onChange={() => field("claimed", value as DjDirectoryParams["claimed"])}>
                {label}
              </DirectoryChoice>
            ))}
          </fieldset>
          <DirectoryChoice type="checkbox" name="upcoming" value="1" className="dj-directory__upcoming" checked={draft.upcoming} onChange={(checked) => field("upcoming", checked)}>
            Only DJs with upcoming performances
          </DirectoryChoice>
          <button type="submit" className="ui-button ui-button--primary">Show DJs</button>
        </form>
      </search>

      <EntityDirectoryResultsRegion label="DJs" live busy={results.isPending || results.isPlaceholderData}>
        {results.isPending ? (
          <p className="entity-directory__loading" role="status">Loading DJs…</p>
        ) : results.isError ? (
          <EntityDirectoryState message="We couldn’t load DJs." onRetry={() => void results.refetch()} />
        ) : items.length === 0 ? (
          <p className="entity-directory__state">No DJs match these filters. Try another city or genre, or clear “Only DJs with upcoming performances”.</p>
        ) : (
          <>
            <p className="dj-directory__total">{total === 1 ? "1 DJ" : `${total} DJs`}</p>
            <ul className="dj-directory__grid">
              {items.map((dj) => <li key={dj.id}><DjCard dj={dj} metroName={dj.metro_slug ? metroNames.get(dj.metro_slug) ?? null : null} /></li>)}
            </ul>
            {total > PAGE_SIZE && (
              <EntityDirectoryPagination offset={offset} pageSize={PAGE_SIZE} count={items.length} total={total} label="DJ directory pages" onPage={(from) => apply(search, from)} />
            )}
          </>
        )}
      </EntityDirectoryResultsRegion>
      <EntityDirectoryFooterLinks kind="dj" />
    </section>
  );
}
