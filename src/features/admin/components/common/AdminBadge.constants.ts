import { type LucideIcon } from "lucide-react";

export interface BadgeVariantConfig {
  /** CSS modifier class suffix (e.g., "submission-pending", "request-approved") */
  modifier: string;
  /** Optional icon to display */
  icon?: LucideIcon;
  /** Label text */
  label: string;
  /** Optional tooltip/title */
  title?: string;
  /** Visually hidden text for screen readers */
  srText?: string;
}

/**
 * Convenience factory for creating consistent badge configs
 */
export function createBadgeConfig(
  prefix: string,
  state: string,
  label: string,
  icon?: LucideIcon,
  title?: string
): BadgeVariantConfig {
  return {
    modifier: `${prefix}-${state}`,
    label,
    icon,
    title,
  };
}

/**
 * Predefined badge configs for common admin patterns
 */
export const BadgePresets = {
  event: {
    draft: createBadgeConfig("event", "draft", "Draft"),
    pending: createBadgeConfig("event", "pending", "Pending Review"),
    in_review: createBadgeConfig("event", "in_review", "In Review"),
    needs_information: createBadgeConfig("event", "needs_information", "Needs Information"),
    approved: createBadgeConfig("event", "approved", "Published"),
    rejected: createBadgeConfig("event", "rejected", "Rejected"),
    withdrawn: createBadgeConfig("event", "withdrawn", "Withdrawn"),
    cancelled: createBadgeConfig("event", "cancelled", "Cancelled"),
    archived: createBadgeConfig("event", "archived", "Archived"),
  },

  submission: {
    pending: createBadgeConfig("submission", "pending", "Pending"),
    in_review: createBadgeConfig("submission", "in_review", "In Review"),
    needs_information: createBadgeConfig("submission", "needs_information", "Needs Information"),
    approved: createBadgeConfig("submission", "approved", "Approved"),
    rejected: createBadgeConfig("submission", "rejected", "Rejected"),
    withdrawn: createBadgeConfig("submission", "withdrawn", "Withdrawn"),
  },

  request: {
    pending: createBadgeConfig("request", "pending", "Pending"),
    approved: createBadgeConfig("request", "approved", "Approved"),
    rejected: createBadgeConfig("request", "rejected", "Rejected"),
  },

  account: {
    active: createBadgeConfig("account", "active", "Active"),
    flagged: createBadgeConfig("account", "flagged", "Flagged"),
    suspended: createBadgeConfig("account", "suspended", "Suspended"),
    banned: createBadgeConfig("account", "banned", "Banned"),
  },

  venue: {
    active: createBadgeConfig("venue", "active", "Active"),
    needs_review: createBadgeConfig("venue", "needs_review", "Needs Review"),
    archived: createBadgeConfig("venue", "archived", "Archived"),
  },

  taxonomy: {
    active: createBadgeConfig("taxonomy", "active", "Active"),
    needs_review: createBadgeConfig("taxonomy", "needs_review", "Needs Review"),
    archived: createBadgeConfig("taxonomy", "archived", "Archived"),
  },

  role: {
    user: createBadgeConfig("role", "user", "User"),
    organizer: createBadgeConfig("role", "organizer", "Organizer"),
    moderator: createBadgeConfig("role", "moderator", "Moderator"),
    admin: createBadgeConfig("role", "admin", "Admin"),
    guest: createBadgeConfig("role", "guest", "Guest"),
  },

  import: {
    valid: createBadgeConfig("import", "valid", "Valid"),
    warning: createBadgeConfig("import", "warning", "Warning"),
    invalid: createBadgeConfig("import", "invalid", "Invalid"),
  },
};