import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AdminFounderRequestsTable from "../components/founders/AdminFounderRequestsTable";
import AdminFounderRequestsFilterDrawer from "../components/founders/AdminFounderRequestsFilterDrawer";
import AdminApproveDialog from "../components/founders/AdminApproveDialog";
import AdminRejectFounderDialog from "../components/founders/AdminRejectFounderDialog";
import AdminPageHeader from "../components/shell/AdminPageHeader";
import AdminViewTabs from "../components/shell/AdminViewTabs";
import AdminEmptyState from "../components/common/AdminEmptyState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import AdminLoadingState from "../components/common/AdminLoadingState";
import { useFounderRequests } from "../hooks/useFounderRequests";
import {
  FOUNDER_REQUEST_VIEWS,
  applyFounderRequestView,
  applyFounderRequestFilters,
  applyFounderRequestSort,
  founderRequestViewCounts,
  type FounderRequestView,
  type FounderRequestFilters,
  type FounderRequestSort,
  type FounderAccessRequestRow,
} from "../model/founderRequestsQuery";

const VIEW_EMPTY_MESSAGE: Record<FounderRequestView, string> = {
  pending: "No pending founder requests.",
  approved: "No approved founder requests yet.",
  rejected: "No rejected founder requests yet.",
  all: "No founder requests found.",
};

export default function AdminFounderRequestsPage() {
  const navigate = useNavigate();
  const {
    requests: allRequests,
    isLoading,
    error,
    isAdmin,
    approveAndSendInvitation,
    isApprovingAndSending,
    approveAndSendInvitationError,
    approveAndSendInvitationResult,
    rejectRequest,
    isRejecting,
  } = useFounderRequests();

  const [filters, setFilters] = useState<FounderRequestFilters>({ status: "all", search: "" });
  const [sort, setSort] = useState<FounderRequestSort>({ key: "requested", dir: "desc" });
  const [view, setView] = useState<FounderRequestView>("pending");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);

  const filteredRequests = applyFounderRequestSort(
    applyFounderRequestView(applyFounderRequestFilters(allRequests, filters), view),
    sort
  );
  const toggleSort = (key: FounderRequestSort["key"]) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "requested" ? "desc" : "asc" }
    );

  const counts = founderRequestViewCounts(allRequests);
  const activeFilterCount =
    Number(filters.status !== "all") + Number(filters.search.trim() !== "");

  const handleAction = (action: "view" | "approve" | "reject", request: FounderAccessRequestRow) => {
    if (action === "view") {
      navigate(`/admin/founder-requests/${request.id}`);
      return;
    }
    setSelectedRequestId(request.id);
    if (action === "approve") setShowApproveDialog(true);
    else setShowRejectDialog(true);
  };

  const handleApprove = (requestId: string) => {
    approveAndSendInvitation(requestId, {
      onSuccess: () => {
        setShowApproveDialog(false);
        setSelectedRequestId(null);
      },
    });
  };

  const handleReject = (requestId: string, reasonCode: string, message: string) => {
    rejectRequest(
      { requestId, reasonCode, message },
      {
        onSuccess: () => {
          setShowRejectDialog(false);
          setSelectedRequestId(null);
        },
      }
    );
  };

  return (
    <div className="admin-founder-requests-page">
      <AdminPageHeader
        title="Founder Requests"
        description="Review organizations asking for founder (Host) access."
        actions={
          <button
            type="button"
            className="admin-btn admin-btn--secondary admin-btn--sm"
            onClick={() => setFilterDrawerOpen(true)}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            Filters
            {activeFilterCount > 0 && (
              <span className="admin-chip">{activeFilterCount}</span>
            )}
          </button>
        }
      />

      <AdminViewTabs
        views={FOUNDER_REQUEST_VIEWS}
        active={view}
        counts={counts}
        ariaLabel="Founder request views"
        selectId="admin-founder-request-view-select"
        selectLabel="Founder request view"
        onChange={setView}
      />

      {error && <AdminErrorBanner message="We couldn't load founder requests." />}

      {!error && (
        <>
          {approveAndSendInvitationError && (
            <div className="admin-banner admin-banner--error" role="alert">
              {approveAndSendInvitationError instanceof Error
                ? approveAndSendInvitationError.message
                : "An error occurred during approval."}
            </div>
          )}

          {approveAndSendInvitationResult && (
            <p role="status">
              {approveAndSendInvitationResult.invitationResult?.deliveryStatus === "attempting"
                ? "Request approved. Invitation email is being sent."
                : `Request approved. Invitation email sent to ${approveAndSendInvitationResult.invitationResult?.email}.`}
            </p>
          )}

          {isLoading ? (
            <AdminLoadingState message="Loading founder requests…" />
          ) : (
            <>
              <AdminFounderRequestsTable
                requests={filteredRequests}
                sort={sort}
                onSortChange={toggleSort}
                onAction={handleAction}
                isLoading={false}
                isAdmin={isAdmin}
              />
              {filteredRequests.length === 0 && (
                <AdminEmptyState align="center" title={VIEW_EMPTY_MESSAGE[view]} />
              )}
            </>
          )}
        </>
      )}

      <AdminFounderRequestsFilterDrawer
        open={filterDrawerOpen}
        filters={filters}
        onFiltersChange={setFilters}
        sort={sort}
        onSortChange={setSort}
        onClose={() => setFilterDrawerOpen(false)}
      />

      <AdminApproveDialog
        requestId={selectedRequestId ?? ""}
        isBusy={isApprovingAndSending}
        onConfirm={handleApprove}
        onCancel={() => setShowApproveDialog(false)}
        isOpen={showApproveDialog}
      />

      <AdminRejectFounderDialog
        requestId={selectedRequestId ?? ""}
        isBusy={isRejecting}
        onConfirm={handleReject}
        onCancel={() => setShowRejectDialog(false)}
        isOpen={showRejectDialog}
      />
    </div>
  );
}
