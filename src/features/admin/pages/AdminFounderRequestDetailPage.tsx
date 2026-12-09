import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import AdminApproveDialog from "../components/founders/AdminApproveDialog";
import AdminRejectFounderDialog from "../components/founders/AdminRejectFounderDialog";
import AdminFounderInvitationSection from "../components/founders/AdminFounderInvitationSection";
import AdminEmptyState from "../components/common/AdminEmptyState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import AdminLoadingState from "../components/common/AdminLoadingState";
import AdminRequestStatusBadge from "../components/organizers/AdminRequestStatusBadge";
import { useFounderHostState, useFounderRequest, useFounderRequests } from "../hooks/useFounderRequests";
import { formatAdminDate, formatAdminShortDate } from "../model/dateFormat";
import {
  type FounderRejectionReasonCode,
  FOUNDER_REJECTION_REASON_LABEL,
  FOUNDER_REQUEST_STATUS_LABEL,
} from "../model/founderRequestsQuery";
import "./AdminFounderRequestDetailPage.css";

export default function AdminFounderRequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    isAdmin,
    approveAndSendInvitation,
    isApprovingAndSending,
    approveAndSendInvitationError,
    approveAndSendInvitationResult,
    rejectRequest,
    isRejecting,
  } = useFounderRequests();
  const { data: request, isLoading, error, refetch } = useFounderRequest(id ?? null);
  const { data: hostState, isLoading: isHostStateLoading } = useFounderHostState(id ?? null);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);

  const handleApprove = (requestId: string) => {
    approveAndSendInvitation(requestId, {
      onSuccess: () => setShowApproveDialog(false),
    });
  };

  const handleReject = (requestId: string, reasonCode: string, message: string) => {
    rejectRequest(
      { requestId, reasonCode, message },
      { onSuccess: () => setShowRejectDialog(false) }
    );
  };

  if (isLoading) {
    return <AdminLoadingState message="Loading founder request…" />;
  }

  if (error) {
    return (
      <AdminErrorBanner
        message="We couldn't load this founder request."
        onRetry={() => void refetch()}
      />
    );
  }

  if (!request) {
    return (
      <AdminEmptyState
        align="center"
        title="Founder request not found"
        description="The request may have been deleted or the link is incorrect."
        action={
          <Link to="/admin/founder-requests" className="admin-btn admin-btn--secondary">
            Founder Requests
          </Link>
        }
      />
    );
  }

  const rejectionReason = request.rejection_reason_code
    ? FOUNDER_REJECTION_REASON_LABEL[request.rejection_reason_code as FounderRejectionReasonCode]
    : null;

  return (
    <div className="admin-request-detail-page">
      <Link to="/admin/founder-requests" className="admin-request-detail-page__back">
        <ArrowLeft size={16} aria-hidden="true" />
        Founder Requests
      </Link>

      <header className="admin-request-detail-page__header">
        <div className="admin-request-detail-page__header-body">
          <h1>{request.organization_name || request.applicant_name}</h1>
          <p className="admin-request-detail-page__identity">
            {request.applicant_name} · <a href={`mailto:${request.email}`}>{request.email}</a>
          </p>
          <div className="admin-request-detail-page__badges">
            <span className={`admin-status admin-status--request-${request.status}`}>
              {FOUNDER_REQUEST_STATUS_LABEL[request.status]}
            </span>
            {request.reviewed_at && (
              <span className="admin-request-detail-page__meta">
                Reviewed {formatAdminDate(request.reviewed_at)}
              </span>
            )}
            {isHostStateLoading ? (
              <span className="admin-request-detail-page__meta">Checking Host access…</span>
            ) : hostState?.hostActive ? (
              <span className="admin-status admin-status--approved">Host Active</span>
            ) : null}
          </div>
        </div>
      </header>

      <div className="admin-request-detail-page__body">
        <article className="admin-card admin-request-detail-page__section">
          <h2>Applicant</h2>
          <dl className="admin-request-detail-page__fields">
            <div className="admin-request-detail-page__field">
              <dt>Name</dt>
              <dd>{request.applicant_name}</dd>
            </div>
            <div className="admin-request-detail-page__field">
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${request.email}`}>{request.email}</a>
              </dd>
            </div>
            <div className="admin-request-detail-page__field admin-request-detail-page__field--full">
              <dt>Message from applicant</dt>
              <dd className="admin-request-detail-page__message">{request.message || "—"}</dd>
            </div>
          </dl>
        </article>

        <article className="admin-card admin-request-detail-page__section">
          <h2>Organization</h2>
          <dl className="admin-request-detail-page__fields">
            <div className="admin-request-detail-page__field">
              <dt>Organization name</dt>
              <dd>{request.organization_name}</dd>
            </div>
            <div className="admin-request-detail-page__field">
              <dt>Instagram</dt>
              <dd>
                {request.instagram ? (
                  <a
                    href={`https://instagram.com/${request.instagram}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    @{request.instagram}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="admin-request-detail-page__field">
              <dt>Website</dt>
              <dd>
                {request.website ? (
                  <a href={request.website} target="_blank" rel="noopener noreferrer">
                    {request.website}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="admin-request-detail-page__field">
              <dt>City</dt>
              <dd>{request.city || "—"}</dd>
            </div>
            <div className="admin-request-detail-page__field">
              <dt>Region / State</dt>
              <dd>{request.region || "—"}</dd>
            </div>
            <div className="admin-request-detail-page__field admin-request-detail-page__field--full">
              <dt>Description</dt>
              <dd className="admin-request-detail-page__message">{request.description || "—"}</dd>
            </div>
          </dl>
        </article>

        {request.status !== "pending" && (
          <article className="admin-card admin-request-detail-page__section">
            <h2>Review</h2>
            <dl className="admin-request-detail-page__fields">
              <div className="admin-request-detail-page__field">
                <dt>Status</dt>
                <dd>
                  <AdminRequestStatusBadge status={request.status} />
                </dd>
              </div>
              <div className="admin-request-detail-page__field">
                <dt>Reviewed at</dt>
                <dd>{request.reviewed_at ? formatAdminShortDate(request.reviewed_at) : "—"}</dd>
              </div>
              {request.status === "rejected" && (
                <>
                  <div className="admin-request-detail-page__field">
                    <dt>Rejection reason</dt>
                    <dd>{rejectionReason ?? "—"}</dd>
                  </div>
                  <div className="admin-request-detail-page__field admin-request-detail-page__field--full">
                    <dt>Rejection message</dt>
                    <dd className="admin-request-detail-page__message">
                      {request.rejection_message || "—"}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </article>
        )}

        {request.status === "approved" && (
          <AdminFounderInvitationSection founderRequestId={request.id} isAdmin={isAdmin} />
        )}

        {approveAndSendInvitationError && (
          <div className="admin-banner admin-banner--error" role="alert">
            {approveAndSendInvitationError instanceof Error
              ? approveAndSendInvitationError.message
              : "An error occurred during approval."}
          </div>
        )}

        {approveAndSendInvitationResult && (
          <p className="admin-request-detail-page__outcome" role="status">
            {approveAndSendInvitationResult.invitationResult?.deliveryStatus === "attempting"
              ? "Request approved. Invitation email is being sent."
              : `Request approved. Invitation email sent to ${approveAndSendInvitationResult.invitationResult?.email}.`}
          </p>
        )}
      </div>

      {isAdmin && request.status === "pending" && (
        <div className="admin-request-detail-page__actions">
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={() => setShowRejectDialog(true)}
          >
            Reject
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={() => setShowApproveDialog(true)}
          >
            Approve &amp; Send Invitation
          </button>
        </div>
      )}

      <AdminApproveDialog
        requestId={request.id}
        isBusy={isApprovingAndSending}
        onConfirm={handleApprove}
        onCancel={() => setShowApproveDialog(false)}
        isOpen={showApproveDialog}
      />

      <AdminRejectFounderDialog
        requestId={request.id}
        isBusy={isRejecting}
        onConfirm={handleReject}
        onCancel={() => setShowRejectDialog(false)}
        isOpen={showRejectDialog}
      />
    </div>
  );
}
