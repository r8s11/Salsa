import "./AdminTableSkeleton.css";

type SkeletonMark = "avatar" | "thumb" | "none";

interface AdminTableSkeletonProps {
  /** Announced loading copy, e.g. "Loading users…". */
  label: string;
  rows?: number;
  /** Leading shape that stands in for a row's avatar/thumbnail. */
  mark?: SkeletonMark;
  showPill?: boolean;
  className?: string;
}

/**
 * Table loading placeholder. Row geometry matches the real tables so the
 * list does not jump when data arrives.
 */
export default function AdminTableSkeleton({
  label,
  rows = 6,
  mark = "none",
  showPill = true,
  className,
}: AdminTableSkeletonProps) {
  const containerClass = ["admin-table-skeleton", className].filter(Boolean).join(" ");

  return (
    <div className={containerClass} aria-busy="true">
      <p role="status" className="admin-table-skeleton__status">
        {label}
      </p>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="admin-table-skeleton__row" aria-hidden="true">
          {mark !== "none" && <span className={`admin-skeleton admin-table-skeleton__${mark}`} />}
          <span className="admin-table-skeleton__lines">
            <span className="admin-skeleton admin-table-skeleton__line" />
            <span className="admin-skeleton admin-table-skeleton__line admin-table-skeleton__line--short" />
          </span>
          {showPill && <span className="admin-skeleton admin-table-skeleton__pill" />}
        </div>
      ))}
    </div>
  );
}
