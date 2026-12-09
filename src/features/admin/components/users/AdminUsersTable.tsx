import { Fragment, useMemo } from "react";
import { Link } from "react-router-dom";
import { Mail } from "lucide-react";
import {
  type AdminUserRow,
  type UserSortKey,
  displayNameFor,
  identityLineFor,
  rowActionItems,
  type UserRowAction,
} from "../../model/usersQuery";
import type { SortDir } from "../../model/listState";

export type { UserRowAction } from "../../model/usersQuery";
import AdminRoleBadge from "./AdminRoleBadge";
import AdminAccountStatusBadge from "./AdminAccountStatusBadge";
import AdminActionMenu from "../common/AdminActionMenu";
import AdminSortableHeader from "../common/AdminSortableHeader";
import AdminTableLoading from "../common/AdminTableLoading";
import AdminTableEmpty from "../common/AdminTableEmpty";
import AdminUserAvatar from "./AdminUserAvatar";
import "./AdminUsersTable.css";

import "../common/AdminTables.css";

function formatJoined(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function contributionsLabel(row: AdminUserRow): string {
  if (row.contributions === 0) return "No contributions";
  return `${row.contributions} contribution${row.contributions === 1 ? "" : "s"}`;
}

interface AdminUsersTableProps {
  users: AdminUserRow[];
  currentUserId: string | null;
  adminCount: number;
  isAdmin: boolean;
  sort: { key: UserSortKey; dir: SortDir };
  onSortChange: (key: UserSortKey) => void;
  onAction: (action: UserRowAction, user: AdminUserRow) => void;
  busy?: { id: string; action: UserRowAction } | null;
  errorId?: string | null;
  error?: string | null;
  isLoading?: boolean;
}

const SortableHeader = (props: {
  label: string;
  sortKey: UserSortKey;
  sort: { key: UserSortKey; dir: SortDir };
  onSortChange: (key: UserSortKey) => void;
  className?: string;
}) => <AdminSortableHeader {...props} buttonClassName="admin-users-table__sort-btn" />;

function UserCell({ row, currentUserId }: { row: AdminUserRow; currentUserId: string | null }) {
  return (
    <div className="admin-users-table__user">
      <AdminUserAvatar row={row} />
      <div className="admin-users-table__user-body">
        <p className="admin-users-table__name">
          <Link to={`/admin/users/${row.id}`}>{displayNameFor(row)}</Link>
          {row.user_id === currentUserId && <span className="admin-chip">You</span>}
        </p>
        <p
          className={
            row.kind === "guest"
              ? "admin-users-table__identity admin-users-table__identity--none"
              : "admin-users-table__identity"
          }
        >
          {identityLineFor(row)}
        </p>
        <p className="admin-users-table__secondary-line">
          {row.email} · Joined {formatJoined(row.created_at)}
        </p>
      </div>
    </div>
  );
}

export default function AdminUsersTable({
  users,
  currentUserId,
  adminCount,
  isAdmin,
  sort,
  onSortChange,
  onAction,
  busy,
  errorId,
  error,
  isLoading = false,
}: AdminUsersTableProps) {
  const actionItemsByRowId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof rowActionItems>>();
    for (const row of users) {
      map.set(row.id, rowActionItems(row, currentUserId, adminCount, isAdmin, onAction));
    }
    return map;
  }, [users, currentUserId, adminCount, isAdmin, onAction]);

  if (isLoading) {
    return <AdminTableLoading label="Loading users…" colSpan={7} />;
  }
  if (users.length === 0) {
    return <AdminTableEmpty title="No users found." />;
  }

  return (
    <>
      <div
        className="admin-users-table__scroll"
        role="region"
        aria-label="Users table"
        tabIndex={0}
      >
        <table className="admin-users-table">
          <caption className="admin-visually-hidden">Users</caption>
          <thead>
            <tr>
              <SortableHeader label="User" sortKey="name" sort={sort} onSortChange={onSortChange} />
              <th scope="col" className="admin-users-table__col--email">
                Email
              </th>
              <th scope="col">Role</th>
              <th scope="col">Status</th>
              <SortableHeader
                label="Joined"
                sortKey="joined"
                sort={sort}
                onSortChange={onSortChange}
                className="admin-users-table__col--joined"
              />
              <SortableHeader
                label="Contributions"
                sortKey="contributions"
                sort={sort}
                onSortChange={onSortChange}
              />
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((row) => {
              const isBusy = busy?.id === row.id;

              return (
                <Fragment key={row.id}>
                  <tr style={isBusy ? { opacity: 0.6 } : undefined}>
                    <td>
                      <UserCell row={row} currentUserId={currentUserId} />
                    </td>
                    <td className="admin-users-table__col--email">
                      <p className="admin-users-table__muted">
                        <Mail size={12} /> {row.email}
                      </p>
                    </td>
                    <td>
                      <AdminRoleBadge role={row.role} />
                    </td>
                    <td>
                      <AdminAccountStatusBadge status={row.status} reason={row.status_reason} />
                    </td>
                    <td className="admin-users-table__col--joined">
                      {formatJoined(row.created_at)}
                    </td>
                    <td>
                      <p>{contributionsLabel(row)}</p>
                      {row.pending_count > 0 && (
                        <p className="admin-users-table__muted">{row.pending_count} pending</p>
                      )}
                    </td>
                    <td>
                      <AdminActionMenu
                        label={`Actions for ${displayNameFor(row)}`}
                        items={actionItemsByRowId.get(row.id)!}
                        disabled={isBusy}
                      />
                    </td>
                  </tr>
                  {errorId === row.id && error && (
                    <tr className="admin-users-table__error">
                      <td colSpan={7} role="alert">
                        Action failed: {error}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="admin-users-cards">
        {users.map((row) => {
          const isBusy = busy?.id === row.id;

          return (
            <li
              key={row.id}
              className="admin-card admin-users-cards__item"
              style={isBusy ? { opacity: 0.6 } : undefined}
            >
              <header className="admin-users-cards__head">
                <AdminUserAvatar row={row} />
                <div className="admin-users-cards__head-body">
                  <p className="admin-users-table__name">
                    <Link to={`/admin/users/${row.id}`}>{displayNameFor(row)}</Link>
                    {row.user_id === currentUserId && <span className="admin-chip">You</span>}
                  </p>
                  <p
                    className={
                      row.kind === "guest"
                        ? "admin-users-table__identity admin-users-table__identity--none"
                        : "admin-users-table__identity"
                    }
                  >
                    {identityLineFor(row)}
                  </p>
                </div>
              </header>
              <div className="admin-users-cards__badges">
                {row.kind !== "guest" && <AdminRoleBadge role={row.role} />}
                <AdminAccountStatusBadge status={row.status} reason={row.status_reason} />
              </div>
              <div className="admin-users-cards__row">
                <span className="admin-users-cards__label">Joined</span>
                <span>{formatJoined(row.created_at)}</span>
              </div>
              <div className="admin-users-cards__row">
                <span className="admin-users-cards__label">Contributions</span>
                <span>
                  {row.pending_count > 0
                    ? `${row.contributions} · ${row.pending_count} pending`
                    : contributionsLabel(row)}
                </span>
              </div>
              {errorId === row.id && error && (
                <p className="admin-users-cards__error" role="alert">
                  Action failed: {error}
                </p>
              )}
              <div className="admin-users-cards__actions">
                <AdminActionMenu
                  label={`Actions for ${displayNameFor(row)}`}
                  items={actionItemsByRowId.get(row.id)!}
                  disabled={isBusy}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
