import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AdminPageHeader from "../components/shell/AdminPageHeader";
import AdminViewTabs from "../components/shell/AdminViewTabs";
import AdminTaxonomyToolbar from "../components/taxonomy/AdminTaxonomyToolbar";
import AdminTaxonomyTable from "../components/taxonomy/AdminTaxonomyTable";
import AdminConfirmDialog from "../components/common/AdminConfirmDialog";
import AdminEmptyState from "../components/common/AdminEmptyState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import AdminTableSkeleton from "../components/common/AdminTableSkeleton";
import { useAdminTaxonomy } from "../hooks/useAdminTaxonomy";
import {
  DEFAULT_TAXONOMY_FILTERS,
  DEFAULT_TAXONOMY_SORT,
  applyTaxonomyView,
  applyTaxonomyFilters,
  applyTaxonomySort,
  taxonomyViewCounts,
  TAXONOMY_VIEWS,
  type TaxonomyFilters,
  type TaxonomySortKey,
  type TaxonomyTerm,
} from "../model/taxonomy";
import {
  taxonomyArchiveCopy,
  taxonomyDeleteCopy,
} from "../model/taxonomyConfirmCopy";
import "./AdminTagsPage.css";

function parseFilters(searchParams: URLSearchParams): TaxonomyFilters {
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const rawView = searchParams.get("view");
  return {
    search: searchParams.get("q") ?? "",
    category: category === "dance_style" || category === "event_attribute" ? category : null,
    status:
      status === "active" || status === "needs_review" || status === "archived" ? status : null,
    view: (rawView ?? "all") as TaxonomyFilters["view"],
  };
}

function paramsFromFilters(filters: TaxonomyFilters): URLSearchParams {
  const output = new URLSearchParams();
  if (filters.search) output.set("q", filters.search);
  if (filters.category) output.set("category", filters.category);
  if (filters.status) output.set("status", filters.status);
  if (filters.view) output.set("view", filters.view);
  return output;
}

export default function AdminTagsPage() {
  const [params, setParams] = useSearchParams();
  const urlFilters = parseFilters(params);
  const { terms, isLoading, error, archive, restore, remove } = useAdminTaxonomy(urlFilters);
  const [pendingAction, setPendingAction] = useState<{
    kind: "archive" | "delete";
    term: TaxonomyTerm;
  } | null>(null);
  const [sort, setSort] = useState(DEFAULT_TAXONOMY_SORT);

  const viewableTerms = useMemo(
    () => applyTaxonomyView(terms ?? [], urlFilters.view),
    [terms, urlFilters.view]
  );

  const filteredTerms = useMemo(
    () => applyTaxonomySort(applyTaxonomyFilters(viewableTerms, urlFilters), sort),
    [viewableTerms, urlFilters, sort]
  );

  const toggleSort = (key: TaxonomySortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );

  const counts = useMemo(() => taxonomyViewCounts(terms ?? []), [terms]);

  const updateFilters = (next: TaxonomyFilters) => {
    setParams(paramsFromFilters(next), { replace: true });
  };

  const clearAllFilters = () => {
    setParams(paramsFromFilters(DEFAULT_TAXONOMY_FILTERS), { replace: true });
  };

  const hasActiveFilters =
    urlFilters.search.length > 0 || urlFilters.category !== null || urlFilters.status !== null;

  const emptyMessage =
    hasActiveFilters && filteredTerms.length === 0
      ? "No taxonomy terms match these filters."
      : terms?.length === 0
        ? "No taxonomy terms yet."
        : null;

  const closePendingAction = () => setPendingAction(null);

  const confirmPendingAction = () => {
    if (!pendingAction) return;
    const mutation = pendingAction.kind === "archive" ? archive : remove;
    mutation.mutate(pendingAction.term.id, { onSuccess: closePendingAction });
  };

  return (
    <>
      <AdminPageHeader
        title="Tags & Taxonomy"
        description="Manage how SalsaSegura classifies events."
        actions={
          <Link to="/admin/tags/new" className="admin-btn admin-btn--primary">
            Add term
          </Link>
        }
      />

      {!isLoading && error && (
        <AdminErrorBanner
          message="We couldn't load taxonomy terms."
          onRetry={() => window.location.reload()}
        />
      )}

      {!error && (
        <>
          <AdminViewTabs
            views={TAXONOMY_VIEWS}
            active={urlFilters.view}
            counts={counts}
            ariaLabel="Taxonomy views"
            selectId="admin-taxonomy-view-select"
            selectLabel="Taxonomy view"
            onChange={(view) => updateFilters({ ...urlFilters, view })}
          />

          <div className="admin-card admin-tags-page__toolbar-card">
            <AdminTaxonomyToolbar filters={urlFilters} onFiltersChange={updateFilters} />
          </div>

          <p className="admin-tags-page__result-count" role="status">
            {filteredTerms.length} term{filteredTerms.length === 1 ? "" : "s"}
          </p>

          <div
            className="admin-card admin-tags-page__table-card"
            id="admin-taxonomy-panel"
            role="tabpanel"
            aria-labelledby={`admin-view-tab-${urlFilters.view}`}
          >
            {isLoading ? (
              <AdminTableSkeleton rows={0} label="Loading taxonomy terms…" />
            ) : emptyMessage ? (
              <AdminEmptyState
                align="center"
                title={emptyMessage}
                action={
                  !hasActiveFilters ? (
                    <Link to="/admin/tags/new" className="admin-btn admin-btn--primary">
                      Add first term
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="admin-btn admin-btn--ghost"
                      onClick={clearAllFilters}
                    >
                      Clear Filters
                    </button>
                  )
                }
              />
            ) : (
              <AdminTaxonomyTable
                terms={filteredTerms}
                sort={sort}
                onSortChange={toggleSort}
                onArchive={(term) => setPendingAction({ kind: "archive", term })}
                onRestore={(id) => restore.mutate(id)}
                onDelete={(term) => setPendingAction({ kind: "delete", term })}
              />
            )}
          </div>
        </>
      )}
      {pendingAction && (
        <AdminConfirmDialog
          {...(pendingAction.kind === "archive"
            ? taxonomyArchiveCopy(pendingAction.term.name)
            : taxonomyDeleteCopy(pendingAction.term.name))}
          isBusy={pendingAction.kind === "archive" ? archive.isPending : remove.isPending}
          error={
            pendingAction.kind === "archive"
              ? (archive.error?.message ?? null)
              : (remove.error?.message ?? null)
          }
          onConfirm={confirmPendingAction}
          onCancel={closePendingAction}
        />
      )}
    </>
  );
}
