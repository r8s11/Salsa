import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAdminUsers } from "../hooks/useAdminUsers";
import { useAdminEvents } from "../hooks/useAdminEvents";
import { useUserAuditLog } from "../hooks/useUserAuditLog";
import { useAuth } from "../../../contexts/useAuth";
import { applyFilters, type EventFilters } from "../model/eventsQuery";
import { auditLogLabelFor, actorLabelFor } from "../model/auditLog";
import {
  displayNameFor,
  identityLineFor,
  rowActionItems,
  ROLE_LABEL,
  ACCOUNT_STATUS_LABEL,
  type AdminUserRow,
  type UserRole,
  type UserRowAction,
} from "../model/usersQuery";
import AdminUserAvatar from "../components/users/AdminUserAvatar";
import AdminRoleBadge from "../components/users/AdminRoleBadge";
import AdminAccountStatusBadge from "../components/users/AdminAccountStatusBadge";
import AdminEmailVerification from "../components/users/AdminEmailVerification";
import AdminStatusBadge from "../components/common/AdminStatusBadge";
import AdminRoleChangeDialog from "../components/users/AdminRoleChangeDialog";
import AdminFlagUserDialog from "../components/users/AdminFlagUserDialog";
import AdminConfirmDialog from "../components/common/AdminConfirmDialog";
import { AdminDetailField, AdminDetailList } from "../components/common/AdminDetailList";
import AdminEmptyState from "../components/common/AdminEmptyState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import AdminLoadingState from "../components/common/AdminLoadingState";
import UserOrganizerAccessPanel from "../components/organizers/UserOrganizerAccessPanel";
import { useResendOrganizerInvitation } from "../hooks/useResendOrganizerInvitation";
import { formatAdminDate } from "../model/dateFormat";
import "./AdminUserDetailPage.css";

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user: authUser, isAdmin } = useAuth();
  const navigate = useNavigate();
  const {
    users: queriedUsers,
    isLoading,
    error,
    refetch,
    setRole,
    settingRoleId,
    roleErrorId,
    roleError,
    setStatus,
    settingStatusId,
    statusErrorId,
    statusError,
  } = useAdminUsers();

  const users = useMemo(() => queriedUsers ?? [], [queriedUsers]);
  const adminCount = useMemo(() => users.filter((u) => u.role === "admin").length, [users]);
  const user = useMemo<AdminUserRow | undefined>(
    () => users.find((candidate) => candidate.id === id),
    [users, id]
  );

  const {
    events: queriedEvents,
    isLoading: isEventsLoading,
    error: eventsError,
    refetch: refetchEvents,
  } = useAdminEvents();
  const events = useMemo(() => queriedEvents ?? [], [queriedEvents]);

  const {
    entries: auditEntries,
    isLoading: isAuditLoading,
    error: auditError,
    refetch: refetchAudit,
  } = useUserAuditLog(user?.kind === "profile" ? (user.id ?? null) : null);

  const {
    resend: resendInvitation,
    isSending: isResendingInvitation,
    sentTo: invitationSentTo,
    error: resendInvitationError,
  } = useResendOrganizerInvitation();

  type PendingAction =
    | { kind: "role" }
    | { kind: "flag" }
    | { kind: "suspend" }
    | { kind: "ban" }
    | { kind: "restore" }
    | { kind: "unflag" }
    | null;
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [announcement, setAnnouncement] = useState("");
  const submitterValue = user?.kind === "guest" ? user.email : user?.user_id;
  const userEvents = useMemo(() => {
    if (!submitterValue) return [];
    const tenDaysAgo = new Date();
    tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
    const filters: EventFilters = {
      q: "",
      from: tenDaysAgo.toISOString(),
      to: null,
      status: [],
      organizer: null,
      venue: null,
      city: null,
      style: null,
      source: null,
      incompleteOnly: false,
      submitter: submitterValue,
    };
    return applyFilters(events, filters, new Date())
      .slice()
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }, [events, submitterValue]);

  const handleAction = (action: UserRowAction, targetUser = user) => {
    if (!targetUser) return;
    switch (action) {
      case "change-role":
        setPendingAction({ kind: "role" });
        break;
      case "flag":
        setPendingAction({ kind: "flag" });
        break;
      case "unflag":
        setPendingAction({ kind: "unflag" });
        break;
      case "suspend":
        setPendingAction({ kind: "suspend" });
        break;
      case "ban":
        setPendingAction({ kind: "ban" });
        break;
      case "view-contributions": {
        const value = targetUser.kind === "guest" ? targetUser.email : (targetUser.user_id ?? "");
        navigate(`/admin/events?submitter=${encodeURIComponent(value)}`);
        break;
      }
      case "restore":
        setPendingAction({ kind: "restore" });
        break;
    }
  };

  const closeDialog = () => setPendingAction(null);

  const announceRoleChange = (role: UserRole) => {
    setAnnouncement(`Role changed to ${ROLE_LABEL[role]}.`);
    closeDialog();
  };

  const announceStatusChange = (status: "flagged" | "suspended" | "banned" | "active") => {
    setAnnouncement(`Account status changed to ${ACCOUNT_STATUS_LABEL[status]}.`);
    closeDialog();
  };

  if (isLoading) {
    return <AdminLoadingState message="Loading user profile…" />;
  }

  if (!isLoading && error) {
    return (
      <AdminErrorBanner message="We couldn't load this account." onRetry={() => refetch()} />
    );
  }

  if (!user) {
    return (
      <AdminEmptyState
        align="center"
        headingLevel="h1"
        title="User not found"
        description="Browse all users to find the account you're looking for."
        action={
          <Link to="/admin/users" className="admin-btn admin-btn--secondary">
            Users
          </Link>
        }
      />
    );
  }

  const isSelf = user.user_id === authUser?.id;
  const isLastAdmin = user.role === "admin" && adminCount <= 1;
  const onlyAdminBanner = isSelf && isLastAdmin;

  return (
    <div className="admin-user-detail-page">
      <p role="status" className="admin-visually-hidden">
        {announcement}
      </p>

      <Link to="/admin/users" className="admin-user-detail-page__back" aria-label="Back to users">
        <ArrowLeft size={20} aria-hidden="true" />
        Users
      </Link>

      <header className="admin-user-detail-page__header admin-card">
        <AdminUserAvatar row={user} size={64} />
        <div className="admin-user-detail-page__header-body">
          <h1>{displayNameFor(user)}</h1>
          <p className="admin-user-detail-page__identity">{identityLineFor(user)}</p>
          <div className="admin-user-detail-page__badges">
            <AdminRoleBadge role={user.role} />
            <AdminAccountStatusBadge status={user.status} reason={user.status_reason} />
          </div>
        </div>
      </header>

      <div className="admin-user-detail-page__layout">
        <div className="admin-user-detail-page__main">
          <section
            className="admin-card admin-user-detail-page__account-intelligence"
            aria-labelledby="account-activity-heading"
          >
            <h2 id="account-activity-heading">Account and activity</h2>
            <AdminDetailList>
              {user.kind === "profile" ? (
                <>
                  <AdminDetailField label="Email">
                    <AdminEmailVerification email={user.email} verified={Boolean(user.email_confirmed_at)} />
                  </AdminDetailField>
                  <AdminDetailField label="Username">{user.username ? `@${user.username}` : "No username set"}</AdminDetailField>
                  <AdminDetailField label="Account Type">Registered User</AdminDetailField>
                  <AdminDetailField label="Role">{ROLE_LABEL[user.role!]}</AdminDetailField>
                </>
              ) : (
                <>
                  <AdminDetailField label="Username">—</AdminDetailField>
                  <AdminDetailField label="Public Profile">None</AdminDetailField>
                  <AdminDetailField label="Account Type">Magic-Link Submitter</AdminDetailField>
                  <AdminDetailField label="Email">
                    <AdminEmailVerification email={user.email} verified={Boolean(user.email_confirmed_at)} />
                  </AdminDetailField>
                </>
              )}
              <AdminDetailField label="Contributions">{user.contributions}</AdminDetailField>
              <AdminDetailField label="Pending">{user.pending_count}</AdminDetailField>
              <AdminDetailField label={user.kind === "guest" ? "First activity" : "Joined"}>
                {formatAdminDate(user.created_at)}
              </AdminDetailField>
              <AdminDetailField label="Last active">
                {formatAdminDate(user.last_active_at)}
              </AdminDetailField>
            </AdminDetailList>
          </section>

          <article className="admin-card admin-user-detail-page__events">
            <h2>Events &amp; Contributions</h2>
            {isEventsLoading ? (
              <p role="status">Loading events…</p>
            ) : eventsError ? (
              <div>
                <p role="alert">We couldn&apos;t load this person&apos;s events.</p>
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  onClick={() => refetchEvents()}
                >
                  Try Again
                </button>
              </div>
            ) : userEvents.length === 0 ? (
              <p>No submissions in the last 10 days.</p>
            ) : (
              <ul className="admin-user-detail-page__events-list" role="list">
                {userEvents.map((event) => (
                  <li key={event.id}>
                    <Link to={`/admin/events?edit=${event.id}`}>{event.title}</Link>
                    <span className="admin-user-detail-page__event-meta">
                      <time dateTime={event.event_date}>
                        {formatAdminDate(event.event_date)}
                      </time>
                      <AdminStatusBadge status={event.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              className="admin-user-detail-page__view-all"
              to={`/admin/events?submitter=${encodeURIComponent(submitterValue ?? "")}`}
            >
              View all in Events <ArrowRight size={20} aria-hidden="true" />
            </Link>
          </article>

          <article className="admin-card admin-user-detail-page__activity">
            <h2>Activity</h2>
            {isAuditLoading ? (
              <p role="status">Loading activity…</p>
            ) : auditError ? (
              <div>
                <p role="alert">We couldn&apos;t load account activity.</p>
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  onClick={() => refetchAudit()}
                >
                  Try Again
                </button>
              </div>
            ) : !auditEntries || auditEntries.length === 0 ? (
              <p>No activity recorded yet.</p>
            ) : (
              <ol className="admin-user-detail-page__timeline" role="list">
                {auditEntries.map((entry) => (
                  <li key={entry.id}>
                    <span className="admin-user-detail-page__timeline-date">
                      {formatAdminDate(entry.created_at)}
                    </span>
                    <span>
                      {auditLogLabelFor(entry)} by {actorLabelFor(entry.actor_id, users)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </article>
        </div>

        <aside className="admin-user-detail-page__side-rail" aria-label="Account operations">
          <article className="admin-card admin-user-detail-page__moderation">
            <h2>Moderation</h2>
            {user.status === "active" ? (
              <p>No moderation concerns.</p>
            ) : (
              <>
                <p>
                  <AdminAccountStatusBadge status={user.status} reason={user.status_reason} />
                </p>
                {user.status_reason && (
                  <p className="admin-user-detail-page__moderation-reason">
                    Reason: {user.status_reason}
                  </p>
                )}
              </>
            )}
          </article>

          <UserOrganizerAccessPanel user={user} isAdmin={isAdmin} />

          {/* An organizer whose email is still unconfirmed has never accepted
              their invitation — the only state where a resend is meaningful. */}
          {user.role === "organizer" && user.user_id && !user.email_confirmed_at && (
            <article className="admin-card admin-user-detail-page__invitation">
              <h2>Pending invitation</h2>
              <p>
                {user.email} has not accepted their invitation yet. Resending mints a new single-use
                link and invalidates the previous one.
              </p>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={isResendingInvitation}
                aria-busy={isResendingInvitation}
                onClick={() => resendInvitation(user.user_id!)}
              >
                {isResendingInvitation ? "Sending…" : "Resend Invitation"}
              </button>
              {invitationSentTo && <p role="status">Invitation resent to {invitationSentTo}.</p>}
              {resendInvitationError && <p role="alert">{resendInvitationError}</p>}
            </article>
          )}

          <article className="admin-card admin-user-detail-page__actions">
            <h2>Administrative Actions</h2>
            {onlyAdminBanner && (
              <div className="admin-banner">
                <p>You are the only administrator.</p>
                <p>Add another Admin before removing your Admin role.</p>
              </div>
            )}
            <div className="admin-user-detail-page__action-buttons">
              {rowActionItems(user, authUser?.id ?? null, adminCount, isAdmin, handleAction).map(
                (item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={
                      item.tone === "danger"
                        ? "admin-btn admin-btn--danger"
                        : "admin-btn admin-btn--secondary"
                    }
                    onClick={item.onSelect}
                  >
                    {item.label}
                  </button>
                )
              )}
            </div>
          </article>
        </aside>
      </div>

      {pendingAction?.kind === "role" && (
        <AdminRoleChangeDialog
          user={user}
          isBusy={settingRoleId === user.id}
          error={roleErrorId === user.id ? roleError : null}
          onConfirm={(role) =>
            setRole({ id: user.id, role }, { onSuccess: () => announceRoleChange(role) })
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "flag" && (
        <AdminFlagUserDialog
          user={user}
          isBusy={settingStatusId === user.id}
          error={statusErrorId === user.id ? statusError : null}
          onConfirm={(reason) =>
            setStatus({ id: user.id, status: "flagged", reason }, { onSuccess: () => announceStatusChange("flagged") })
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "suspend" && (
        <AdminConfirmDialog
          title={`Suspend ${user.username ? `@${user.username}` : displayNameFor(user)}?`}
          body="This account will temporarily lose access to restricted platform actions, including submitting events. You can restore it at any time."
          confirmLabel="Suspend User"
          tone="danger"
          reasonField={{ label: "Reason (optional)", required: false }}
          isBusy={settingStatusId === user.id}
          error={statusErrorId === user.id ? statusError : null}
          onConfirm={(reason) =>
            setStatus({ id: user.id, status: "suspended", reason }, { onSuccess: () => announceStatusChange("suspended") })
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "ban" && (
        <AdminConfirmDialog
          title={`Ban ${user.username ? `@${user.username}` : displayNameFor(user)}?`}
          body="This user will lose access to SalsaSegura when their session next refreshes. Existing content will not automatically be deleted."
          confirmLabel="Ban User"
          tone="danger"
          reasonField={{ label: "Reason", required: true }}
          isBusy={settingStatusId === user.id}
          error={statusErrorId === user.id ? statusError : null}
          onConfirm={(reason) =>
            setStatus({ id: user.id, status: "banned", reason }, { onSuccess: () => announceStatusChange("banned") })
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "restore" && (
        <AdminConfirmDialog
          title={`Restore access for ${user.username ? `@${user.username}` : displayNameFor(user)}?`}
          body="Access is restored immediately. Their role is unchanged."
          confirmLabel="Restore access"
          tone="neutral"
          isBusy={settingStatusId === user.id}
          error={statusErrorId === user.id ? statusError : null}
          onConfirm={() =>
            setStatus({ id: user.id, status: "active" }, { onSuccess: () => announceStatusChange("active") })
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "unflag" && (
        <AdminConfirmDialog
          title={`Remove the flag on ${user.username ? `@${user.username}` : displayNameFor(user)}?`}
          body="The account returns to Active. The flag reason is cleared."
          confirmLabel="Remove flag"
          tone="neutral"
          isBusy={settingStatusId === user.id}
          error={statusErrorId === user.id ? statusError : null}
          onConfirm={() =>
            setStatus({ id: user.id, status: "active" }, { onSuccess: () => announceStatusChange("active") })
          }
          onCancel={closeDialog}
        />
      )}
    </div>
  );
}
