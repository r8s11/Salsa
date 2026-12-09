import "./AdminTableLoading.css";
import "../common/AdminTables.css";

interface AdminTableLoadingProps {
  /** Announced loading copy, e.g. "Loading events…". */
  label: string;
  /** Number of skeleton rows to render. */
  rows?: number;
  /** Column span for each loading row. */
  colSpan?: number;
  /** Classes on the scroll container. */
  className?: string;
  /** Classes on the table element. */
  tableClassName?: string;
}

/** Shared table loading state: a scrollable table frame with skeleton rows
 *  that match the real table's geometry so the list does not jump on load. */
export default function AdminTableLoading({
  label = "Loading…",
  rows = 5,
  colSpan,
  className,
  tableClassName,
}: AdminTableLoadingProps) {
  return (
    <div className={["admin-table-loading-wrap", className].filter(Boolean).join(" ")}
      role="region"
      aria-label={label}
      tabIndex={0}
      aria-busy="true"
    >
      <table className={["admin-table-loading-table", tableClassName].filter(Boolean).join(" ")}>
        <caption className="admin-visually-hidden">{label}</caption>
        <thead>
          <tr>
            <th scope="col" colSpan={colSpan ?? 1} />
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, index) => (
            <tr key={index} className="admin-table-loading__row" aria-hidden="true">
              <td colSpan={colSpan ?? 1}>
                <div className="admin-table-loading">
                  <div className="admin-skeleton admin-skeleton--title" />
                  <div className="admin-skeleton admin-skeleton--meta" />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
