import { useQueries } from "@tanstack/react-query";
import { fetchEntityDirectory } from "../../api/entitiesRepo";
import type { DirectorySearch } from "../../hooks/useEntityDirectory";
import { ENTITY_COLLECTIONS, collectionLabel, type PublicEntityKind } from "../../model";
import { EntityCard, InstructorCard } from "./EntityDirectoryResults";
import { EntityDirectoryResultsRegion, EntityDirectorySkeleton, EntityDirectoryState } from "./EntityDirectoryState";

// "All kinds" results read as sections in this order: places and people
// first, then the nights themselves, then the broad taxonomy. Each kind is
// fetched on its own so one busy kind (weekly events) cannot crowd out the rest.
const KIND_ORDER: PublicEntityKind[] = ["school", "venue", "organizer", "instructor", "dj", "series", "event", "city", "style"];
const PREVIEW = 6;

type Props = {
  label: string;
  search: DirectorySearch;
  onSeeAll: (kind: PublicEntityKind) => void;
};

export function EntityDirectorySections({ label, search, onSeeAll }: Props) {
  const results = useQueries({
    queries: KIND_ORDER.map((kind) => ({
      queryKey: ["public-entity-directory", kind, search.query, search.city || null, search.borough || null, PREVIEW + 1, 0],
      // One extra row says whether "See all" leads anywhere.
      queryFn: () => fetchEntityDirectory({ ...search, kind, limit: PREVIEW + 1, offset: 0 }),
    })),
  });
  const isPending = results.some((result) => result.isPending);
  const failed = results.some((result) => result.error);
  const sections = KIND_ORDER
    .map((kind, index) => ({ kind, rows: results[index].data ?? [] }))
    .filter((section) => section.rows.length > 0);
  const retry = () => results.forEach((result) => { if (result.error) void result.refetch(); });

  return (
    <EntityDirectoryResultsRegion label={label} busy={isPending} focusable>
      {isPending ? (
        <>
          <p className="entity-directory__loading" role="status">Loading results…</p>
          <EntityDirectorySkeleton />
        </>
      ) : failed && sections.length === 0 ? (
        <EntityDirectoryState message="We couldn’t load these results." onRetry={retry} />
      ) : sections.length === 0 ? (
        <p className="entity-directory__state">No results found. Try another name or city.</p>
      ) : (
        <div className="entity-directory__borough-groups entity-directory__kind-groups">
          {failed && <EntityDirectoryState message="Some categories didn’t load." onRetry={retry} />}
          {sections.map(({ kind, rows }) => {
            const teachers = kind === "instructor";
            const more = rows.length > PREVIEW;
            return (
              <section key={kind} aria-labelledby={`directory-section-${kind}`}>
                <div className="entity-directory__section-head">
                  <h2 id={`directory-section-${kind}`}>{collectionLabel(kind)}</h2>
                  {more && (
                    <button type="button" className="ui-button ui-button--ghost" onClick={() => onSeeAll(kind)}>
                      See all {ENTITY_COLLECTIONS[kind]}
                    </button>
                  )}
                </div>
                <ul className={teachers ? "entity-directory__roster" : "entity-directory__grid"}>
                  {rows.slice(0, PREVIEW).map((entity) => (
                    <li key={`${entity.kind}:${entity.id}`}>
                      {teachers ? <InstructorCard entity={entity} heading="h3" /> : <EntityCard entity={entity} heading="h3" />}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </EntityDirectoryResultsRegion>
  );
}
