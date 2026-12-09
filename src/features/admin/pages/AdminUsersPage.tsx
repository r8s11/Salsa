import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminUsers } from "../hooks/useAdminUsers";
import AdminUserForm from "../components/users/AdminUserForm";
import { useAuth } from "../../../contexts/useAuth";
import {
  applyUserView,
  applyUserFilters,
  applyUserSort,
  userViewCounts,
  USER_VIEWS,
  ROLE_LABEL,
  ACCOUNT_STATUS_LABEL,
  ACCOUNT_KIND_LABEL,
  type AdminUserRow,
  type AccountStatus,
  type UserFilters,
  type UserRole,
  USERS_LIST,
} from "../model/usersQuery";
import type { CreatedAccount } from "../api/profilesRepo";
import { useListState } from "../hooks/useListState";
import { usePagedList } from "../hooks/usePagedList";
import AdminPageHeader from "../components/shell/AdminPageHeader";
import AdminViewTabs from "../components/shell/AdminViewTabs";
import AdminUsersToolbar from "../components/users/AdminUsersToolbar";
import AdminUsersFilterDrawer from "../components/users/AdminUsersFilterDrawer";
import AdminUsersTable, { type UserRowAction } from "../components/users/AdminUsersTable";
import AdminPagination from "../components/common/AdminPagination";
import AdminConfirmDialog from "../components/common/AdminConfirmDialog";
import AdminEmptyState from "../components/common/AdminEmptyState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import AdminFilterChips, { type AdminFilterChip } from "../components/common/AdminFilterChips";
import AdminTableSkeleton from "../components/common/AdminTableSkeleton";
import { formatAdminDateKey } from "../model/dateFormat";
import AdminRoleChangeDialog from "../components/users/AdminRoleChangeDialog";
import AdminFlagUserDialog from "../components/users/AdminFlagUserDialog";
import "./AdminUsersPage.css";

type PendingUserAction =
  | { kind: "role"; user: AdminUserRow }
  | { kind: "flag"; user: AdminUserRow }
  | { kind: "suspend"; user: AdminUserRow }
  | { kind: "ban"; user: AdminUserRow }
  | { kind: "restore"; user: AdminUserRow }
  | { kind: "unflag"; user: AdminUserRow }
  | null;

export default function AdminUsersPage() {
  const { user, isAdmin } = useAuth();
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
    createUser,
    isCreating,
    createError,
  } = useAdminUsers();

  const [pendingAction, setPendingAction] = useState<PendingUserAction>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastRowAction, setLastRowAction] = useState<UserRowAction | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createdUser, setCreatedUser] = useState<CreatedAccount | null>(null);

  const users = useMemo(() => queriedUsers ?? [], [queriedUsers]);

  const list = useListState(USERS_LIST);
  const { view, filters, sort } = list.state;
  const sorted = useMemo(
    () => applyUserSort(applyUserFilters(applyUserView(users, view), filters), sort.key, sort.dir),
    [users, view, filters, sort]
  );
  const { total, pageRows: pagedUsers, bounds, toggleSort } = usePagedList({
    list,
    rows: sorted,
    ready: Boolean(queriedUsers),
  });

  const counts = useMemo(() => userViewCounts(users), [users]);
  const adminCount = useMemo(() => users.filter((u) => u.role === "admin").length, [users]);

  const handleFiltersChange = (nextFilters: UserFilters) => list.change({ filters: nextFilters });
  const clearAllFilters = () =>
    handleFiltersChange({ q: "", role: [], status: [], kind: null, from: null, to: null });
  const { page: currentPage, pageCount, from, to, size } = bounds;

  const chips: AdminFilterChip[] = [];
  if (filters.q)
    chips.push({
      key: "q",
      label: `"${filters.q}"`,
      onRemove: () => handleFiltersChange({ ...filters, q: "" }),
    });
  filters.role.forEach((role) => {
    chips.push({
      key: `role-${role}`,
      label: ROLE_LABEL[role],
      onRemove: () =>
        handleFiltersChange({ ...filters, role: filters.role.filter((r) => r !== role) }),
    });
  });
  filters.status.forEach((status) => {
    chips.push({
      key: `status-${status}`,
      label: ACCOUNT_STATUS_LABEL[status],
      onRemove: () =>
        handleFiltersChange({ ...filters, status: filters.status.filter((s) => s !== status) }),
    });
  });
  if (filters.kind) {
    chips.push({
      key: "kind",
      label: ACCOUNT_KIND_LABEL[filters.kind],
      onRemove: () => handleFiltersChange({ ...filters, kind: null }),
    });
  }
  if (filters.from || filters.to) {
    const label =
      filters.from && filters.to
        ? `${formatAdminDateKey(filters.from)} – ${formatAdminDateKey(filters.to)}`
        : filters.from
          ? `From ${formatAdminDateKey(filters.from)}`
          : `Until ${formatAdminDateKey(filters.to!)}`;
    chips.push({
      key: "date",
      label,
      onRemove: () => handleFiltersChange({ ...filters, from: null, to: null }),
    });
  }

  const drawerFilterCount = [filters.kind, filters.from, filters.to].filter(Boolean).length;

  const busy = settingRoleId
    ? { id: settingRoleId, action: lastRowAction ?? "change-role" }
    : settingStatusId
      ? { id: settingStatusId, action: lastRowAction ?? "suspend" }
      : null;
  const errorId = roleErrorId ?? statusErrorId;
  const rowError = roleErrorId ? roleError : statusErrorId ? statusError : null;

  const handleRowAction = (action: UserRowAction, targetUser: AdminUserRow) => {
    setLastRowAction(action);
    switch (action) {
      case "view-contributions": {
        const value = targetUser.kind === "guest" ? targetUser.email : (targetUser.user_id ?? "");
        navigate(`/admin/events?submitter=${encodeURIComponent(value)}`);
        break;
      }
      case "change-role":
        setPendingAction({ kind: "role", user: targetUser });
        break;
      case "flag":
        setPendingAction({ kind: "flag", user: targetUser });
        break;
      case "unflag":
        setPendingAction({ kind: "unflag", user: targetUser });
        break;
      case "suspend":
        setPendingAction({ kind: "suspend", user: targetUser });
        break;
      case "ban":
        setPendingAction({ kind: "ban", user: targetUser });
        break;
      case "restore":
        setPendingAction({ kind: "restore", user: targetUser });
        break;
    }
  };

  const closeDialog = () => setPendingAction(null);

  const confirmRoleChange = (role: UserRole) => {
    if (!pendingAction || pendingAction.kind !== "role") return;
    setRole(
      { id: pendingAction.user.id, role },
      {
        onSuccess: () => {
          setAnnouncement(`Role changed to ${ROLE_LABEL[role]}`);
          closeDialog();
        },
      }
    );
  };

  const confirmFlag = (reason: string) => {
    if (!pendingAction || pendingAction.kind !== "flag") return;
    setStatus(
      { id: pendingAction.user.id, status: "flagged", reason },
      {
        onSuccess: () => {
          setAnnouncement(`${identityLabel(pendingAction.user)} flagged`);
          closeDialog();
        },
      }
    );
  };

  const confirmStatusChange = (status: AccountStatus, successLabel: string, reason?: string) => {
    if (!pendingAction) return;
    setStatus(
      { id: pendingAction.user.id, status, reason: reason ?? null },
      {
        onSuccess: () => {
          setAnnouncement(successLabel);
          closeDialog();
        },
      }
    );
  };

  function identityLabel(targetUser: AdminUserRow): string {
    return targetUser.username ? `@${targetUser.username}` : targetUser.display_name || "Account";
  }

  const isRoleDialogBusy =
    pendingAction?.kind === "role" && settingRoleId === pendingAction.user.id;
  const isStatusDialogBusy =
    pendingAction !== null &&
    pendingAction.kind !== "role" &&
    settingStatusId === pendingAction.user.id;

  const noFiltersActive = chips.length === 0;
  const emptyDb = !isLoading && !error && users.length === 0;

  return (
    <>
      <AdminPageHeader
        title="Users"
        description="Manage SalsaSegura accounts, roles, and account status."
        actions={
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={() => setShowCreateDialog(true)}
          >
            Add User
          </button>
        }
      />

      <p role="status" className="admin-visually-hidden">
        {announcement}
      </p>

      {!isLoading && error && (
        <AdminErrorBanner message="We couldn't load users." onRetry={() => refetch()} />
      )}

      {!error && (
        <>
          <AdminViewTabs
            views={USER_VIEWS}
            active={view}
            counts={counts}
            ariaLabel="User views"
            selectId="admin-users-view-select"
            selectLabel="User view"
            onChange={(nextView) => list.change({ view: nextView })}
          />

          <div className="admin-card admin-users-page__toolbar-card">
            <AdminUsersToolbar
              filters={filters}
              onFiltersChange={handleFiltersChange}
              sort={sort}
              onSortChange={(nextSort) => list.change({ sort: nextSort })}
              drawerFilterCount={drawerFilterCount}
              onOpenDrawer={() => setDrawerOpen(true)}
            />

            <AdminFilterChips chips={chips} onClearAll={clearAllFilters} />
          </div>

          <p role="status" className="admin-users-page__result-count">
            {total} user{total === 1 ? "" : "s"}
          </p>

          <div
            className="admin-card admin-users-page__table-card"
            role="tabpanel"
            aria-labelledby={`admin-view-tab-${view}`}
          >
            {isLoading ? (
              <AdminTableSkeleton rows={8} label="Loading users…" mark="avatar" />
            ) : emptyDb ? (
              <AdminEmptyState
                title="No users yet"
                description="Accounts appear here as soon as someone signs up."
              />
            ) : total === 0 && !noFiltersActive ? (
              <AdminEmptyState
                title="No users match these filters."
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
            ) : total === 0 && view === "flagged" ? (
              <AdminEmptyState title="No flagged accounts." />
            ) : total === 0 && view === "suspended" ? (
              <AdminEmptyState title="No suspended accounts." />
            ) : total === 0 && view === "banned" ? (
              <AdminEmptyState title="No banned accounts." />
            ) : total === 0 && view === "guests" ? (
              <AdminEmptyState title="No magic-link submitters." />
            ) : total === 0 ? (
              <AdminEmptyState
                title={`No ${USER_VIEWS.find((entry) => entry.view === view)?.label} users`}
              />
            ) : (
              <>
                <AdminUsersTable
                  users={pagedUsers}
                  currentUserId={user?.id ?? null}
                  adminCount={adminCount}
                  isAdmin={isAdmin}
                  sort={sort}
                  onSortChange={toggleSort}
                  onAction={handleRowAction}
                  busy={busy}
                  errorId={errorId}
                  error={rowError}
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

      <AdminUsersFilterDrawer
        open={drawerOpen}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onClose={() => setDrawerOpen(false)}
      />

      {pendingAction?.kind === "role" && (
        <AdminRoleChangeDialog
          user={pendingAction.user}
          isBusy={isRoleDialogBusy}
          error={roleErrorId === pendingAction.user.id ? roleError : null}
          onConfirm={confirmRoleChange}
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "flag" && (
        <AdminFlagUserDialog
          user={pendingAction.user}
          isBusy={isStatusDialogBusy}
          error={statusErrorId === pendingAction.user.id ? statusError : null}
          onConfirm={confirmFlag}
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "suspend" && (
        <AdminConfirmDialog
          title={`Suspend ${identityLabel(pendingAction.user)}?`}
          body="This account will temporarily lose access to restricted platform actions, including submitting events. You can restore it at any time."
          confirmLabel="Suspend User"
          tone="danger"
          reasonField={{ label: "Reason (optional)", required: false }}
          isBusy={isStatusDialogBusy}
          error={statusErrorId === pendingAction.user.id ? statusError : null}
          onConfirm={(reason) =>
            confirmStatusChange(
              "suspended",
              `${identityLabel(pendingAction.user)} suspended`,
              reason
            )
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "ban" && (
        <AdminConfirmDialog
          title={`Ban ${identityLabel(pendingAction.user)}?`}
          body="This user will lose access to SalsaSegura when their session next refreshes. Existing content will not automatically be deleted."
          confirmLabel="Ban User"
          tone="danger"
          reasonField={{ label: "Reason", required: true }}
          isBusy={isStatusDialogBusy}
          error={statusErrorId === pendingAction.user.id ? statusError : null}
          onConfirm={(reason) =>
            confirmStatusChange("banned", `${identityLabel(pendingAction.user)} banned`, reason)
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "restore" && (
        <AdminConfirmDialog
          title={`Restore access for ${identityLabel(pendingAction.user)}?`}
          body="Access is restored immediately. Their role is unchanged."
          confirmLabel="Restore access"
          tone="neutral"
          isBusy={isStatusDialogBusy}
          error={statusErrorId === pendingAction.user.id ? statusError : null}
          onConfirm={() =>
            confirmStatusChange("active", `${identityLabel(pendingAction.user)} restored`)
          }
          onCancel={closeDialog}
        />
      )}

      {pendingAction?.kind === "unflag" && (
        <AdminConfirmDialog
          title={`Remove the flag on ${identityLabel(pendingAction.user)}?`}
          body="The account returns to Active. The flag reason is cleared."
          confirmLabel="Remove flag"
          tone="neutral"
          isBusy={isStatusDialogBusy}
          error={statusErrorId === pendingAction.user.id ? statusError : null}
          onConfirm={() => confirmStatusChange("active", "Flag removed")}
          onCancel={closeDialog}
        />
      )}

      {(showCreateDialog || createdUser) && (
        <AdminUserForm
          isBusy={isCreating}
          error={createError}
          created={createdUser}
          onSubmit={(params) => {
            createUser(params, {
              onSuccess: (invited) => {
                setShowCreateDialog(false);
                setCreatedUser(invited);
                setAnnouncement(`${invited.email} created as ${ROLE_LABEL[invited.role]}.`);
              },
            });
          }}
          onCancel={() => {
            setShowCreateDialog(false);
            setCreatedUser(null);
          }}
        />
      )}
    </>
  );
}
