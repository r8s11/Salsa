import React from "react";
import { type BadgeVariantConfig } from "./AdminBadge.constants";
import "./AdminBadge.css";

export interface AdminBadgeProps {
  /** Single variant config */
  variant?: BadgeVariantConfig;
  /** Multiple variants for compound badges */
  variants?: BadgeVariantConfig[];
  /** Additional className */
  className?: string;
}

/**
 * Unified badge component for all admin status/role/quality indicators.
 * Uses the shared `.admin-status` base class from AdminBadges.css.
 * Modifiers follow the pattern: --{prefix}-{state} (e.g., submission-pending, request-approved)
 */
export default function AdminBadge({ variant, variants, className }: AdminBadgeProps) {
  const configs = variants ?? (variant ? [variant] : []);

  if (configs.length === 0) return null;

  return (
    <span className={["admin-status", ...configs.map((c) => `admin-status--${c.modifier}`), className].filter(Boolean).join(" ")}>
      {configs.map((config, idx) => (
        <React.Fragment key={idx}>
          {config.icon && <config.icon size={12} aria-hidden="true" />}
          <span className="admin-badge__label">{config.label}</span>
          {config.srText && <span className="admin-visually-hidden">{config.srText}</span>}
        </React.Fragment>
      ))}
    </span>
  );
}
