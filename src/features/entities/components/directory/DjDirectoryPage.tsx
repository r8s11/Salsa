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
      <header className="entity-directory__intro">
        <h1 id="dj-directory-title">{metroName ? `DJs in ${metroName}` : "DJ directory"}</h1>
        <p>The DJs behind salsa and bachata nights. See where they play next, where they hold residencies, and how to book them.</p>
      </header>

      <search>
        <form className="dj-directory__filters" aria-label="Filter DJs" onSubmit={submit}>
          <label className="dj-directory__query">
            <span>Search</span>
            <input type="search" name="q" value={draft.query} maxLength={100} autoComplete="off" onChange={(event) => field("query", event.target.value)} placeholder="Name or specialty" />
          </label>
          <label>
            <span>Metropolitan area</span>
            <select name="metro" value={draft.metro} onChange={(event) => setDraft((current) => ({ ...current, metro: event.target.value, borough: "" }))}>
              <option value="">All cities</option>
              {metros.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
            </select>
          </label>
          {draft.metro === NYC && (
            <label>
              <span>NYC borough</span>
              <select name="borough" value={draft.borough} onChange={(event) => field("borough", event.target.value)}>
                <option value="">All boroughs</option>
                {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
              </select>
            </label>
          )}
          <label>
            <span>Genre</span>
            <select name="genre" value={draft.genre} onChange={(event) => field("genre", event.target.value)}>
              <option value="">All genres</option>
              {(styles.data ?? []).map((style) => <option key={style.slug} value={style.slug}>{style.name}</option>)}
            </select>
          </label>
          <fieldset className="dj-directory__claimed">
            <legend>Profile</legend>
            {([["", "Any"], ["claimed", "Managed by the DJ"], ["unclaimed", "Not yet claimed"]] as const).map(([value, label]) => (
              <label key={value || "any"}>
                <input type="radio" name="claimed" value={value} checked={draft.claimed === value} onChange={() => field("claimed", value)} />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="dj-directory__upcoming">
            <input type="checkbox" name="upcoming" value="1" checked={draft.upcoming} onChange={(event) => field("upcoming", event.target.checked)} />
            Only DJs with upcoming performances
          </label>
          <button type="submit" className="ui-button ui-button--primary">Show DJs</button>
        </form>
      </search>

      <section className="entity-directory__results" aria-label="DJs" aria-live="polite" aria-busy={results.isPending || results.isPlaceholderData}>
        {results.isPending ? (
          <p className="entity-directory__loading" role="status">Loading DJs…</p>
        ) : results.isError ? (
          <div className="entity-directory__state" role="alert">
            <p>We couldn’t load DJs.</p>
            <button type="button" className="ui-button ui-button--secondary" onClick={() => void results.refetch()}>Try again</button>
          </div>
        ) : items.length === 0 ? (
          <p className="entity-directory__state">No DJs match these filters. Try another city or genre, or clear “Only DJs with upcoming performances”.</p>
        ) : (
          <>
            <p className="dj-directory__total">{total === 1 ? "1 DJ" : `${total} DJs`}</p>
            <ul className="dj-directory__grid">
              {items.map((dj) => <li key={dj.id}><DjCard dj={dj} metroName={dj.metro_slug ? metroNames.get(dj.metro_slug) ?? null : null} /></li>)}
            </ul>
            {total > PAGE_SIZE && (
              <nav className="entity-directory__pagination" aria-label="DJ directory pages">
                <button type="button" className="ui-button ui-button--secondary" disabled={offset === 0} onClick={() => apply(search, Math.max(0, offset - PAGE_SIZE))}>Previous</button>
                <span>Showing {offset + 1}–{offset + items.length} of {total}</span>
                <button type="button" className="ui-button ui-button--secondary" disabled={offset + PAGE_SIZE >= total} onClick={() => apply(search, offset + PAGE_SIZE)}>Next</button>
              </nav>
            )}
          </>
        )}
      </section>
      <p className="entity-directory__all"><Link to="/discover">Search every category</Link></p>
      <p className="entity-directory__all"><Link to="/request-listing?kind=dj">Not listed? Request a listing</Link></p>
    </section>
  );
}
