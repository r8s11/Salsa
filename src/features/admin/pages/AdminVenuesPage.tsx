import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAdminVenues } from "../hooks/useAdminVenues";
import { useListState } from "../hooks/useListState";
import { usePagedList } from "../hooks/usePagedList";
import {
  VENUE_VIEWS,
  VENUES_LIST,
  applyVenueView,
  applyVenueFilters,
  applyVenueSort,
  venueViewCounts,
  type VenueView,
  type VenueFilters,
  type VenueSort,
  type VenueStatus,
  type VenueRow,
  type VenueAction,
} from "../model/venuesQuery";
import AdminPageHeader from "../components/shell/AdminPageHeader";
import AdminVenuesToolbar from "../components/venues/AdminVenuesToolbar";
import AdminVenuesFilterDrawer from "../components/venues/AdminVenuesFilterDrawer";
import AdminVenuesTable from "../components/venues/AdminVenuesTable";
import AdminPagination from "../components/common/AdminPagination";
import AdminConfirmDialog from "../components/common/AdminConfirmDialog";
import AdminEmptyState from "../components/common/AdminEmptyState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import AdminFilterChips, { type AdminFilterChip } from "../components/common/AdminFilterChips";
import AdminTableSkeleton from "../components/common/AdminTableSkeleton";
import type { ActionMenuItem } from "../components/common/AdminActionMenu";
import "./AdminVenuesPage.css";

type PendingAction = { kind: "archive"; venue: VenueRow } | null;

export default function AdminVenuesPage() {
  const {
    venues: queriedVenues,
    isLoading,
    error,
    refetch,
    archive: archiveVenue,
    isArchiving,
    archiveError,
    resetArchive,
  } = useAdminVenues();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [announcement, setAnnouncement] = useState("");

  const venues = useMemo(() => queriedVenues ?? [], [queriedVenues]);

  const list = useListState(VENUES_LIST);
  const { view, filters, sort } = list.state;
  const sorted = useMemo(
    () => applyVenueSort(applyVenueFilters(applyVenueView(venues, view), filters), sort.key, sort.dir),
    [venues, view, filters, sort]
  );
  const { total, pageRows: pagedVenues, bounds, toggleSort } = usePagedList({
    list,
    rows: sorted,
    ready: Boolean(queriedVenues),
  });
  const { page: currentPage, pageCount, from, to, size } = bounds;

  const counts = useMemo(() => venueViewCounts(venues), [venues]);

  const handleFiltersChange = (nextFilters: VenueFilters) => list.change({ filters: nextFilters });

  const clearAllFilters = () =>
    list.change({
      view: "all",
      filters: { q: "", city: [], state: [], status: [], has_upcoming: null },
    });

  // Search has its own field in the toolbar; this badge counts only drawer filters.
  const drawerFilterCount =
    filters.city.length +
    filters.state.length +
    filters.status.length +
    (filters.has_upcoming !== null ? 1 : 0);

  const chips: AdminFilterChip[] = [];
  if (filters.q)
    chips.push({
      key: "q",
      label: `Search: “${filters.q}”`,
      onRemove: () => handleFiltersChange({ ...filters, q: "" }),
    });
  if (filters.status.length > 0) {
    chips.push({
      key: "status",
      label: filters.status
        .map((s) => {
          const entry = VENUE_VIEWS.find((o) => o.view === s);
          return entry ? entry.label : s;
        })
        .join(", "),
      onRemove: () => handleFiltersChange({ ...filters, status: [] }),
    });
  }
  if (filters.city.length > 0) {
    chips.push({
      key: "city",
      label: filters.city.join(", "),
      onRemove: () => handleFiltersChange({ ...filters, city: [] }),
    });
  }
  if (filters.state.length > 0) {
    chips.push({
      key: "state",
      label: filters.state.join(", "),
      onRemove: () => handleFiltersChange({ ...filters, state: [] }),
    });
  }
  if (filters.has_upcoming !== null) {
    chips.push({
      key: "has_upcoming",
      label: filters.has_upcoming ? "Has upcoming events" : "No upcoming events",
      onRemove: () => handleFiltersChange({ ...filters, has_upcoming: null }),
    });
  }

  const busy = isArchiving
    ? { id: pendingAction?.venue?.id ?? "", action: "archive" as VenueAction }
    : null;

  const handleRowAction = (action: VenueAction, target: VenueRow) => {
    if (action === "view") {
      navigate(`/admin/venues/${target.id}`);
    } else if (action === "archive") {
      resetArchive();
      setPendingAction({ kind: "archive", venue: target });
    }
  };

  const closeDialog = () => setPendingAction(null);

  const isError = !!error;
  const emptyDb = !isLoading && !isError && venues.length === 0;

  return (
    <>
      <AdminPageHeader
        title="Venues"
        description="Manage venue records. Archived venues don't appear in event submission forms."
        actions={<Link to="/admin/venues/new" className="admin-btn admin-btn--primary">Create venue</Link>}
      />

      <p role="status" className="admin-visually-hidden">
        {announcement}
      </p>

      {!isLoading && isError && (
        <AdminErrorBanner message="We couldn't load venues." onRetry={() => refetch()} />
      )}

      {!isError && (
        <>
          <AdminVenuesToolbar
            view={view}
            onViewChange={(nextView) => list.change({ view: nextView })}
            counts={counts}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            sort={sort}
            onSortChange={(nextSort) => list.change({ sort: nextSort })}
            drawerFilterCount={drawerFilterCount}
            onOpenDrawer={() => setDrawerOpen(true)}
          />

          <AdminFilterChips
            chips={chips}
            onClearAll={clearAllFilters}
            clearLabel="Clear filters"
            minChipsForClear={1}
            chipClassName="admin-venues-page__chip"
            clearClassName="admin-btn--sm"
            className="admin-venues-page__chips"
          />

          <p role="status" className="admin-visually-hidden">
            {total} venue{total === 1 ? "" : "s"}
          </p>

          <div
            className="admin-card admin-venues-page__table-card"
            id="admin-venues-panel"
            role="tabpanel"
            aria-labelledby={`admin-view-tab-${view}`}
          >
            {isLoading ? (
              <AdminTableSkeleton label="Loading venues…" mark="avatar" />
            ) : emptyDb ? (
              <AdminEmptyState
                align="center"
                title="No venues"
                description="No venue records have been created yet. Use Create venue to add the first one."
              />
            ) : total === 0 ? (
              <AdminEmptyState
                align="center"
                title="No venues match this view."
                description="Change the view or clear filters to see every venue."
                action={
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={clearAllFilters}
                  >
                    Clear filters
                  </button>
                }
              />
            ) : (
              <>
                <AdminVenuesTable
                  venues={pagedVenues}
                  sort={sort}
                  onSortChange={(key) => toggleSort(key as VenueSort["key"])}
                  onAction={handleRowAction}
                  busy={busy}
                  errorId={null}
                  error={null}
                />
                <AdminPagination
                  page={currentPage}
                  pageCount={pageCount}
                  total={total}
                  from={from}
                  to={to}
                  size={size}
                  onPageChange={(nextPage) => list.change({ page: nextPage })}
                  onSizeChange={(nextSize) => list.change({ size: nextSize })}
                />
              </>
            )}
          </div>
        </>
      )}

      <AdminVenuesFilterDrawer
        open={drawerOpen}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onApply={() => {
          setDrawerOpen(false);
        }}
        onClose={() => setDrawerOpen(false)}
      />

      {pendingAction?.kind === "archive" && (
        <AdminConfirmDialog
          title={`Archive ${pendingAction.venue.name}?`}
          body="Archived venues will no longer appear in event submission forms. Past events will keep their location text."
          confirmLabel="Archive Venue"
          busyLabel="Archiving…"
          isBusy={isArchiving}
          tone="neutral"
          error={archiveError}
          onConfirm={() => {
            const { id, name } = pendingAction.venue;
            archiveVenue(id, {
              onSuccess: () => {
                setPendingAction(null);
                setAnnouncement(`${name} archived.`);
              },
            });
          }}
          onCancel={closeDialog}
        />
      )}
    </>
  );
}

export type { VenueView, VenueSort, VenueStatus, VenueRow, VenueAction, ActionMenuItem };
