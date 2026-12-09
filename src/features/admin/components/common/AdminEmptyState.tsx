import type { ReactNode } from "react";
import "./AdminEmptyState.css";

interface AdminEmptyStateProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** Center the copy, for pages whose empty state replaces a whole table. */
  align?: "start" | "center";
  headingLevel?: "h1" | "h2";
  className?: string;
}

/** Empty result block: what is missing, and the one action that changes it. */
export default function AdminEmptyState({
  title,
  description,
  action,
  align = "start",
  headingLevel: Heading = "h2",
  className,
}: AdminEmptyStateProps) {
  const containerClass = [
    "admin-empty-state",
    align === "center" ? "admin-empty-state--center" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={containerClass}>
      <Heading>{title}</Heading>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
