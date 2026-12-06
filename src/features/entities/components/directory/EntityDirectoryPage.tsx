import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import routeMeta from "../../../../shared/seo/routeMeta.json";
import { useDocumentMeta } from "../../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../../utils/seo";
import { ENTITY_COLLECTIONS, ENTITY_DIRECTORY_PATHS, ENTITY_LABELS, type PublicEntityKind } from "../../model";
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
  useDocumentMeta({
    title: label,
    description: routeMeta.directories.find((entry) => entry.path === path)?.description
      ?? "Explore the people and places behind salsa and bachata on Salsa Segura.",
    canonical: canonicalUrl(path),
    robots: "index, follow",
  });

  function backToHub() {
    directory.clearSearch();
    setBrowseKind(undefined);
    requestAnimationFrame(() => sectionRef.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus());
  }

  // "See all venues" narrows the same search to that kind, form included.
  function seeAll(nextKind: PublicEntityKind) {
    directory.submitSearch({ ...directory.search, kind: nextKind });
    requestAnimationFrame(() => {
      const results = sectionRef.current?.querySelector<HTMLElement>(".entity-directory__results");
      results?.scrollIntoView({ block: "start" });
      results?.focus();
    });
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
