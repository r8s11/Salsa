import { useMemo, useState } from "react";
import { useOrganizerRequests } from "../hooks/useOrganizerRequests";
import { useListState } from "../hooks/useListState";
import { usePagedList } from "../hooks/usePagedList";
import {
  REQUEST_VIEWS,
  ORGANIZER_REQUESTS_LIST,
  applyRequestFilters,
  applyRequestView,
  applyRequestSort,
  requestViewCounts,
  type RequestView,
  type RequestFilters,
  type RequestSort,
  type RequestStatus,
  type RequestRowAction,
  type OrganizerRequestRow,
} from "../model/organizerRequestsQuery";
import type { RejectionReasonCode } from "../model/organizerRequestsQuery";
import AdminPageHeader from "../components/shell/AdminPageHeader";
import AdminViewTabs from "../components/shell/AdminViewTabs";
import AdminOrganizerRequestsToolbar from "../components/organizers/AdminOrganizerRequestsToolbar";
import AdminOrganizerRequestsFilterDrawer from "../components/organizers/AdminOrganizerRequestsFilterDrawer";
import AdminOrganizerRequestsTable from "../components/organizers/AdminOrganizerRequestsTable";
import AdminPagination from "../components/common/AdminPagination";
import AdminConfirmDialog from "../components/common/AdminConfirmDialog";
import AdminEmptyState from "../components/common/AdminEmptyState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import AdminFilterChips, { type AdminFilterChip } from "../components/common/AdminFilterChips";
import AdminTableSkeleton from "../components/common/AdminTableSkeleton";
import AdminRejectOrganizerDialog from "../components/organizers/AdminRejectOrganizerDialog";
import type { ActionMenuItem } from "../components/common/AdminActionMenu";
import "./AdminOrganizerRequestsPage.css";

/** Pending action + the request it applies to, so the dialog knows the target. */
type PendingAction =
  | { kind: "approve"; request: OrganizerRequestRow }
  | { kind: "reject"; request: OrganizerRequestRow }
  | null;

export default function AdminOrganizerRequestsPage() {
  const {
    requests: queriedRequests,
    isLoading,
    error,
    refetch,
    approve: approveRequest,
    isApproving,
    approveError,
    approveErrorId,
    reject: rejectRequest,
    isRejecting,
    rejectError,
    rejectErrorId,
  } = useOrganizerRequests();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [announcement, setAnnouncement] = useState("");

  const requests = useMemo(() => queriedRequests ?? [], [queriedRequests]);

  const list = useListState(ORGANIZER_REQUESTS_LIST);
  const { view, filters, sort } = list.state;
  // Apply the view tab first, then filters, then sort — same pipeline
  // shape as AdminUsersPage's `applyUserView → applyUserFilters → sort`.
  const sorted = useMemo(
    () =>
      applyRequestSort(applyRequestFilters(applyRequestView(requests, view), filters), sort.key, sort.dir),
    [requests, view, filters, sort]
  );
  const { total, pageRows: pagedRequests, bounds, toggleSort } = usePagedList({
    list,
    rows: sorted,
    ready: Boolean(queriedRequests),
  });
  const { page: currentPage, pageCount, from, to, size } = bounds;

  const counts = useMemo(() => requestViewCounts(requests), [requests]);

  const handleFiltersChange = (nextFilters: RequestFilters) => list.change({ filters: nextFilters });

  const clearAllFilters = () =>
    handleFiltersChange({ ...filters, q: "", from: null, to: null });

  const chips: AdminFilterChip[] = [];
  if (filters.q)
    chips.push({
      key: "q",
      label: `"${filters.q}"`,
      onRemove: () => handleFiltersChange({ ...filters, q: "" }),
    });
  if (filters.from || filters.to) {
    const label =
      filters.from && filters.to
        ? `${filters.from} – ${filters.to}`
        : filters.from
          ? `From ${filters.from}`
          : `Until ${filters.to!}`;
    chips.push({
      key: "date",
      label,
      onRemove: () => handleFiltersChange({ ...filters, from: null, to: null }),
    });
  }

  const noFiltersActive = chips.length === 0;

  const busy = isApproving
    ? { id: approveErrorId ?? "", action: "approve" as RequestRowAction }
    : isRejecting
      ? { id: rejectErrorId ?? "", action: "reject" as RequestRowAction }
      : null;

  const handleRowAction = (action: RequestRowAction, target: OrganizerRequestRow) => {
    if (action === "view") {
      window.location.href = `/admin/organizer-requests/${target.id}`;
    } else if (action === "approve") {
      setPendingAction({ kind: "approve", request: target });
    } else if (action === "reject") {
      setPendingAction({ kind: "reject", request: target });
    }
  };

  const closeDialog = () => setPendingAction(null);

  const confirmApprove = () => {
    if (!pendingAction) return;
    approveRequest({
      id: pendingAction.request.id,
      internal_note: null,
    });
    setPendingAction(null);
    setAnnouncement("Organizer access granted.");
  };

  const confirmReject = (params: {
    reason_code: RejectionReasonCode;
    reason_message?: string | null;
    internal_note?: string | null;
  }) => {
    if (!pendingAction) return;
    rejectRequest({
      id: pendingAction.request.id,
      reason_code: params.reason_code,
      reason_message: params.reason_message,
      internal_note: params.internal_note,
    });
    setPendingAction(null);
    setAnnouncement("Organizer request rejected.");
  };

  const isError = !!error;
  const emptyDb = !isLoading && !isError && requests.length === 0;

  return (
    <>
      <AdminPageHeader
        title="Organizer Requests"
        description="Review organizer requests. Approve to grant organizer access — the applicant can create and publish events under the proposed brand."
      />

      <p role="status" className="admin-visually-hidden">
        {announcement}
      </p>

      {!isLoading && isError && (
        <AdminErrorBanner message="We couldn't load organizer requests." onRetry={() => refetch()} />
      )}

      {!isError && (
        <>
          <AdminViewTabs
            views={REQUEST_VIEWS}
            active={view}
            counts={counts}
            ariaLabel="Request views"
            selectId="admin-organizer-requests-view-select"
            selectLabel="Request view"
            onChange={(nextView) => list.change({ view: nextView })}
          />

          <div className="admin-card admin-organizer-requests-page__toolbar-card">
            <AdminOrganizerRequestsToolbar
              filters={filters}
              onFiltersChange={handleFiltersChange}
              sort={sort}
              onSortChange={(nextSort) => list.change({ sort: nextSort })}
              drawerFilterCount={0 /* type + accountStatus + date range — wired later */}
              onOpenDrawer={() => setDrawerOpen(true)}
            />

            <AdminFilterChips
              chips={chips}
              onClearAll={clearAllFilters}
              className="admin-organizer-requests-page__chips"
              clearClassName="admin-organizer-requests-page__clear-all"
            />
          </div>

          <p role="status" className="admin-organizer-requests-page__result-count">
            {total} request{total === 1 ? "" : "s"}
          </p>

          <div
            className="admin-card admin-organizer-requests-page__table-card"
            role="tabpanel"
            aria-labelledby={`admin-view-tab-${view}`}
          >
            {isLoading ? (
              <AdminTableSkeleton label="Loading organizer requests…" mark="avatar" />
            ) : emptyDb ? (
              <AdminEmptyState
                align="center"
                title="No organizer requests"
                description="Organizer requests appear here as soon as someone submits one."
              />
            ) : total === 0 && !noFiltersActive ? (
              <AdminEmptyState
                align="center"
                title="No requests match these filters."
                action={
                  <button
                    type="button"
                    className="admin-btn admin-btn--ghost"
                    onClick={clearAllFilters}
                  >
                    Clear Filters
                  </button>
                }
              />
            ) : (
              <>
                <AdminOrganizerRequestsTable
                  requests={pagedRequests}
                  sort={sort}
                  onSortChange={(key) => toggleSort(key as RequestSort["key"])}
                  onAction={handleRowAction}
                  busy={busy}
                  errorId={approveErrorId ?? rejectErrorId}
                  error={approveError || rejectError}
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

      <AdminOrganizerRequestsFilterDrawer
        open={drawerOpen}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onClose={() => setDrawerOpen(false)}
      />

      {/* Quick-approve confirmation — pre-checked accounts only via the dialog.
          The table's action menu routes here for approval. */}
      {pendingAction?.kind === "approve" && (
        <AdminConfirmDialog
          title={`Approve organizer access for ${pendingAction.request.applicant_username ? `@${pendingAction.request.applicant_username}` : (pendingAction.request.proposed_name ?? "this organizer")}?`}
          body="This person will be able to create and publish their own events, edit and cancel them, and manage an organizer brand. They will NOT receive Moderator or Admin permissions."
          confirmLabel="Approve Organizer"
          isBusy={isApproving}
          tone="neutral"
          error={approveErrorId === pendingAction.request.id ? approveError : null}
          onConfirm={confirmApprove}
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "reject" && (
        <AdminRejectOrganizerDialog
          open
          isBusy={isRejecting}
          error={rejectErrorId === pendingAction.request.id ? rejectError : null}
          onCancel={closeDialog}
          onConfirm={confirmReject}
        />
      )}
    </>
  );
}

// Re-export types for the table's handler signature.
export type { RequestView, RequestSort, RequestStatus, RequestRowAction, ActionMenuItem };
