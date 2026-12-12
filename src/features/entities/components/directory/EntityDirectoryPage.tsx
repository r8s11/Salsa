import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import routeMeta from "../../../../shared/seo/routeMeta.json";
import { useDocumentMeta } from "../../../../shared/seo/useDocumentMeta";
import { filterCombinationRobots } from "../../../../shared/seo/filterCombinationRobots";
import { canonicalUrl, generateBreadcrumbStructuredData, injectStructuredData } from "../../../../utils/seo";
import { ENTITY_COLLECTIONS, ENTITY_DIRECTORY_PATHS, ENTITY_LABELS, type PublicEntityKind } from "../../model";
import { hasTeachingCriteria } from "../../model/teaching";
import { useEntityDirectory } from "../../hooks/useEntityDirectory";
import { DiscoverHub } from "./DiscoverHub";
import { EntityDirectoryResults } from "./EntityDirectoryResults";
import { EntityDirectorySearch } from "./EntityDirectorySearch";
import { EntityDirectorySections } from "./EntityDirectorySections";
import { MANAGED_KINDS } from "../../../workspaces/model";
import "./EntityDirectoryPage.css";

export default function EntityDirectoryPage({ kind }: { kind?: PublicEntityKind }) {
  const path = kind ? ENTITY_DIRECTORY_PATHS[kind] : "/discover";
  const label = kind ? `${ENTITY_LABELS[kind]} directory` : "Discover dance communities";
  const resultLabel = kind ? ENTITY_COLLECTIONS[kind] : "results";
  const directory = useEntityDirectory(kind);
  const sectionRef = useRef<HTMLElement>(null);
  // Browse kind lives in page state only: picking a shelf keeps the hub open,
  // it does not run a search or touch the URL.
  const [browseKind, setBrowseKind] = useState<PublicEntityKind | undefined>(undefined);
  // Focus moves after the new view has rendered. A frame callback can run
  // before React mounts the results, which left "See all" with no focus at all.
  const [focusRequest, setFocusRequest] = useState<"results" | "search" | null>(null);
  const teachingSet = Boolean(directory.search.teaching && hasTeachingCriteria(directory.search.teaching));
  const filtered = Boolean(directory.search.query) || teachingSet || Boolean(directory.search.borough);
  const directoryParams = new URLSearchParams();
  if (directory.search.query) directoryParams.set("q", directory.search.query);
  if (directory.search.city) directoryParams.set("city", directory.search.city);
  if (directory.search.borough) directoryParams.set("borough", directory.search.borough);
  if (!kind && directory.search.kind) directoryParams.set("kind", directory.search.kind);
  if (teachingSet) directoryParams.set("teaching", "1");
  useDocumentMeta({
    title: label,
    description: routeMeta.directories.find((entry) => entry.path === path)?.description
      ?? "Explore the people and places behind salsa and bachata on Salsa Segura.",
    canonical: canonicalUrl(path),
    // A plain city browse stays indexable; a stacked filter combination does
    // not (see filterCombinationRobots). Free text is always noindex.
    robots: filterCombinationRobots(directoryParams, { directory: true })
      ?? (filtered ? undefined : "index, follow"),
  });

  useEffect(() => {
    const id = "directory-breadcrumb-data";
    document.getElementById(id)?.remove();
    const directoryLabel = kind
      ? ENTITY_COLLECTIONS[kind].charAt(0).toUpperCase() + ENTITY_COLLECTIONS[kind].slice(1)
      : "Discover";
    const breadcrumbItems = [
      { name: "Home", url: "/" },
      { name: directoryLabel, url: path },
    ];
    const breadcrumbData = generateBreadcrumbStructuredData(breadcrumbItems);
    if (!breadcrumbData) return;
    injectStructuredData(breadcrumbData.replace(/</g, "\\u003c"), id);
    return () => document.getElementById(id)?.remove();
  }, [kind, path]);

  // Both views render a results region, so focus lands on whatever the new URL
  // shows: the narrowed list after "See all", the search field after Back.
  useEffect(() => {
    if (!focusRequest) return;
    // Router navigations commit in a transition, so hold the request until the
    // view it names is on screen. Focusing the old view would lose focus when
    // React swaps it out.
    const ready = focusRequest === "results" ? Boolean(directory.search.kind) : !directory.active;
    if (!ready) return;
    const host = sectionRef.current;
    const target = focusRequest === "results"
      ? host?.querySelector<HTMLElement>(".entity-directory__results")
      : host?.querySelector<HTMLInputElement>("input[type=search]");
    if (!target) return;
    target.focus({ preventScroll: focusRequest === "results" });
    if (focusRequest === "results" && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ block: "start" });
    }
    setFocusRequest(null);
  }, [focusRequest, directory.active, directory.search.kind, directory.searchKey]);

  function backToHub() {
    directory.clearSearch();
    setBrowseKind(undefined);
    setFocusRequest("search");
  }

  // "See all venues" narrows the same search to that kind, form included.
  function seeAll(nextKind: PublicEntityKind) {
    directory.submitSearch({ ...directory.search, kind: nextKind });
    setFocusRequest("results");
  }

  return (
    <section ref={sectionRef} className={kind ? "entity-directory" : "entity-directory entity-directory--main"} aria-labelledby="entity-directory-title">
      <header className="entity-directory__intro">
        {kind ? (
          <>
            <h1 id="entity-directory-title">{label}</h1>
            <p>
              {kind === "instructor"
                ? "The teachers behind the classes, workshops, and socials."
                : "Find the people and places shaping salsa, bachata, and Latin dance near you."}
            </p>
          </>
        ) : (
          <>
            <h1 id="entity-directory-title">Discover the scene<span className="entity-directory__dot" aria-hidden="true">.</span></h1>
            <p>Meet local artists and find schools and venues for salsa and bachata.</p>
          </>
        )}
      </header>
      <EntityDirectorySearch
        key={directory.searchKey}
        kind={kind}
        initial={directory.search}
        onSearch={directory.submitSearch}
        browseKind={browseKind}
        onKindChange={!kind ? setBrowseKind : undefined}
      />
      {directory.active ? (
        <>
          {!kind && (
            <p className="entity-directory__back">
              <button type="button" className="ui-button ui-button--ghost" onClick={backToHub}>Back to every directory</button>
            </p>
          )}
          {directory.search.kind
            ? <EntityDirectoryResults label={label} resultLabel={resultLabel} directory={directory} />
            : <EntityDirectorySections label={label} search={directory.search} onSeeAll={seeAll} />}
        </>
      ) : (
        <DiscoverHub focus={browseKind} />
      )}
      {kind && <p className="entity-directory__all"><Link to="/discover">Search every category</Link></p>}
      {(!kind || MANAGED_KINDS.some((managed) => managed === kind)) && (
        <p className="entity-directory__all">
          <Link to={kind ? `/request-listing?kind=${kind}` : "/request-listing"}>Not listed? Request a listing</Link>
        </p>
      )}
    </section>
  );
}
export { EntityDirectoryPage };
