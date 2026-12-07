import { initials } from "../../../shared/utils/initials";
import { ListChecks, UserCog, Flag, FlagOff, PauseCircle, Ban, RotateCcw } from "lucide-react";
import type { ActionMenuItem } from "../components/common/AdminActionMenu";
import { enumParam, parseCsvParam, type ListDefinition, type SortDir } from "./listState";

export type AccountKind = "profile" | "guest";
export type UserRole = "user" | "moderator" | "organizer" | "admin";
export type AccountStatus = "active" | "flagged" | "suspended" | "banned";

export interface AdminUserRow {
  kind: AccountKind;
  id: string; // profiles.id, or "guest:<lowercased email>"
  user_id: string | null; // null for guests
  email: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  role: UserRole | null; // null for guests
  status: AccountStatus;
  status_reason: string | null;
  created_at: string;
  last_active_at: string;
  contributions: number;
  pending_count: number;
  email_confirmed_at: string | null;
  approved_count: number;
}

export type UserView =
  | "all"
  | "registered"
  | "organizers"
  | "moderators"
  | "flagged"
  | "suspended"
  | "banned"
  | "guests";
export type UserSortKey = "joined" | "name" | "contributions" | "active";
export interface UserSort {
  key: UserSortKey;
  dir: SortDir;
}

export interface UserFilters {
  q: string;
  role: UserRole[];
  status: AccountStatus[];
  kind: AccountKind | null;
  from: string | null; // yyyy-mm-dd, inclusive, against created_at calendar date
  to: string | null;
}

export const ROLE_LABEL: Record<UserRole, string> = {
  user: "User",
  moderator: "Moderator",
  organizer: "Organizer",
  admin: "Admin",
};

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  active: "Active",
  flagged: "Flagged",
  suspended: "Suspended",
  banned: "Banned",
};

export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = {
  profile: "Registered",
  guest: "Magic-link only",
};

export const USER_VIEWS: { view: UserView; label: string }[] = [
  { view: "all", label: "All Users" },
  { view: "registered", label: "Registered" },
  { view: "organizers", label: "Organizers" },
  { view: "moderators", label: "Moderators" },
  { view: "flagged", label: "Flagged" },
  { view: "suspended", label: "Suspended" },
  { view: "banned", label: "Banned" },
  { view: "guests", label: "Magic-Link Submitters" },
];

export const DEFAULT_USER_SORT: UserSort = {
  key: "joined",
  dir: "desc",
};

const USER_ROLES: UserRole[] = ["user", "moderator", "organizer", "admin"];
const ACCOUNT_STATUSES: AccountStatus[] = ["active", "flagged", "suspended", "banned"];
const ACCOUNT_KINDS: AccountKind[] = ["profile", "guest"];
const USER_SORT_KEYS: UserSortKey[] = ["joined", "name", "contributions", "active"];

export const USERS_LIST: ListDefinition<UserView, UserFilters, UserSort> = {
  view: enumParam(
    "view",
    USER_VIEWS.map((entry) => entry.view),
    "all"
  ),
  filters: {
    parse: (params) => {
      const kind = params.get("type");
      return {
        q: params.get("q") ?? "",
        role: parseCsvParam(params, "role", USER_ROLES),
        status: parseCsvParam(params, "status", ACCOUNT_STATUSES),
        kind: ACCOUNT_KINDS.includes(kind as AccountKind) ? (kind as AccountKind) : null,
        from: params.get("from"),
        to: params.get("to"),
      };
    },
    toParams: (filters) => ({
      q: filters.q,
      role: filters.role.join(","),
      status: filters.status.join(","),
      type: filters.kind,
      from: filters.from,
      to: filters.to,
    }),
  },
  sort: {
    parse: (params) => {
      const key = params.get("sort");
      return {
        key: USER_SORT_KEYS.includes(key as UserSortKey) ? (key as UserSortKey) : DEFAULT_USER_SORT.key,
        dir: params.get("dir") === "asc" ? "asc" : "desc",
      };
    },
    toParams: (sort) => ({ sort: sort.key, dir: sort.dir }),
  },
};

const VIEW_PREDICATES: Record<UserView, (row: AdminUserRow) => boolean> = {
  all: () => true,
  registered: (row) => row.kind === "profile",
  organizers: (row) => row.role === "organizer",
  moderators: (row) => row.role === "moderator",
  flagged: (row) => row.status === "flagged",
  suspended: (row) => row.status === "suspended",
  banned: (row) => row.status === "banned",
  guests: (row) => row.kind === "guest",
};

export function displayNameFor(row: AdminUserRow): string {
  if (row.kind === "guest") return row.display_name ?? "Guest Submitter";
  return row.display_name?.trim() || "Unnamed account";
}

export function identityLineFor(row: AdminUserRow): string {
  if (row.kind === "guest") return "No public profile";
  if (row.username) return "@" + row.username;
  return "No username set";
}

export function initialsFor(row: AdminUserRow): string {
  if (row.kind === "guest") return "";
  return initials(displayNameFor(row));
}

export function applyUserView(rows: AdminUserRow[], view: UserView): AdminUserRow[] {
  const predicate = VIEW_PREDICATES[view];
  return rows.filter(predicate);
}

export function applyUserFilters(rows: AdminUserRow[], filters: UserFilters): AdminUserRow[] {
  const q = filters.q.trim().toLowerCase();

  return rows.filter((row) => {
    if (q) {
      const haystack = [row.display_name, row.username, row.email]
        .filter((value): value is string => Boolean(value))
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filters.role.length > 0 && (row.role === null || !filters.role.includes(row.role)))
      return false;

    if (filters.status.length > 0 && !filters.status.includes(row.status)) return false;

    if (filters.kind && row.kind !== filters.kind) return false;

    if (filters.from || filters.to) {
      const createdDate = row.created_at.slice(0, 10);
      if (filters.from && createdDate < filters.from) return false;
      if (filters.to && createdDate > filters.to) return false;
    }

    return true;
  });
}

export function applyUserSort(
  rows: AdminUserRow[],
  key: UserSortKey,
  dir: SortDir
): AdminUserRow[] {
  const indexed = rows.map((row, index) => ({ row, index }));

  indexed.sort((a, b) => {
    const cmp =
      key === "name"
        ? displayNameFor(a.row).localeCompare(displayNameFor(b.row), undefined, {
            sensitivity: "base",
          })
        : key === "contributions"
          ? a.row.contributions - b.row.contributions
          : key === "active"
            ? Date.parse(a.row.last_active_at) - Date.parse(b.row.last_active_at)
            : Date.parse(a.row.created_at) - Date.parse(b.row.created_at);

    if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
    return a.index - b.index;
  });

  return indexed.map(({ row }) => row);
}

export function userViewCounts(rows: AdminUserRow[]): Record<UserView, number> {
  const counts = {} as Record<UserView, number>;
  (Object.keys(VIEW_PREDICATES) as UserView[]).forEach((view) => {
    const predicate = VIEW_PREDICATES[view];
    counts[view] = rows.filter(predicate).length;
  });
  return counts;
}

export type UserRowAction =
  "view-contributions" | "change-role" | "flag" | "unflag" | "suspend" | "ban" | "restore";

// Row action menu contents by row identity/status — this matrix is the contract.
export function rowActionItems(
  user: AdminUserRow,
  currentUserId: string | null,
  adminCount: number,
  isAdmin: boolean,
  onAction: (action: UserRowAction, user: AdminUserRow) => void
): ActionMenuItem[] {
  const viewContributions: ActionMenuItem = {
    id: "view-contributions",
    label: user.kind === "guest" ? "View Submissions" : "View Contributions",
    icon: ListChecks,
    onSelect: () => onAction("view-contributions", user),
  };

  if (user.kind === "guest") {
    return [viewContributions];
  }
  if (user.user_id === currentUserId) {
    return [viewContributions];
  }
  if (user.role === "admin" && adminCount <= 1) {
    return [viewContributions];
  }

  const changeRole: ActionMenuItem = {
    id: "change-role",
    label: "Change Role",
    icon: UserCog,
    separatorBefore: true,
    onSelect: () => onAction("change-role", user),
  };
  const flag: ActionMenuItem = {
    id: "flag",
    label: "Flag",
    icon: Flag,
    separatorBefore: true,
    onSelect: () => onAction("flag", user),
  };
  const unflag: ActionMenuItem = {
    id: "unflag",
    label: "Remove Flag",
    icon: FlagOff,
    separatorBefore: true,
    onSelect: () => onAction("unflag", user),
  };
  const suspend: ActionMenuItem = {
    id: "suspend",
    label: "Suspend",
    icon: PauseCircle,
    onSelect: () => onAction("suspend", user),
  };
  const ban: ActionMenuItem = {
    id: "ban",
    label: "Ban",
    icon: Ban,
    tone: "danger",
    onSelect: () => onAction("ban", user),
  };
  const restore: ActionMenuItem = {
    id: "restore",
    label: "Restore Access",
    icon: RotateCcw,
    separatorBefore: true,
    onSelect: () => onAction("restore", user),
  };

  switch (user.status) {
    case "active":
      return [viewContributions, ...(isAdmin ? [changeRole] : []), flag, suspend, ban];
    case "flagged":
      return [viewContributions, ...(isAdmin ? [changeRole] : []), unflag, suspend, ban];
    case "suspended":
      return [viewContributions, restore, ban];
    case "banned":
      return [viewContributions, restore];
  }
}
