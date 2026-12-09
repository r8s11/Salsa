import type { ReactNode } from "react";
import "../common/AdminTables.css";

interface AdminTableEmptyProps {
  /** Empty-state heading text, e.g. "No events found." */
  title: string;
  /** Optional description shown below the title. */
  description?: string;
  /** Optional action rendered below the description. */
  action?: ReactNode;
  /** Classes on the container. */
  className?: string;
}

/** Shared empty-table state: what is missing, and the one action that changes it. */
export default function AdminTableEmpty({
  title,
  description,
  action,
  className,
}: AdminTableEmptyProps) {
  return (
    <div className={["admin-table-empty", className].filter(Boolean).join(" ")} role="status">
      <p>{title}</p>
      {description && <p className="admin-table-empty__description">{description}</p>}
      {action && <p className="admin-table-empty__action">{action}</p>}
    </div>
  );
}
