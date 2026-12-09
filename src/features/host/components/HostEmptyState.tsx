import type { ReactNode } from "react";
import "./HostEmptyState.css";

interface HostEmptyStateProps {
  /** Omit for a one-line note inside a list. */
  title?: string;
  children?: ReactNode;
  /** The action that changes the state, if there is one. */
  action?: ReactNode;
  className?: string;
}

/** Dashed placeholder for an empty roster, a filtered-out list or a missing record. */
export default function HostEmptyState({
  title,
  children,
  action,
  className,
}: HostEmptyStateProps) {
  return (
    <div className={["host-empty-state", className].filter(Boolean).join(" ")}>
      {title && <h2>{title}</h2>}
      {children}
      {action}
    </div>
  );
}
