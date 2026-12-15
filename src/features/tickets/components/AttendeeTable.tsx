import { AttendeeRow, type AttendeeRowAction } from "./AttendeeRow";
import { AttendeeSearch } from "./AttendeeSearch";
import { AttendeeFilters, type FilterGroup, type FilterSelection } from "./AttendeeFilters";

export interface AttendeeTableRecord {
  id: string;
  name: string;
  email?: string;
  ticketType?: string;
  registration?: string;
  attendance?: string;
  timestampLabel?: string;
}

export interface AttendeeTableProps {
  rows: AttendeeTableRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  filterGroups?: FilterGroup[];
  filterSelection?: FilterSelection;
  onFilterChange?: (selection: FilterSelection) => void;
  selectedIds?: string[];
  onSelectChange?: (id: string) => void;
  rowActions?: (row: AttendeeTableRecord) => AttendeeRowAction[];
  sort?: { column: string; direction: "asc" | "desc" } | null;
  onSortChange?: (sort: { column: string; direction: "asc" | "desc" }) => void;
  pagination?: { page: number; pageCount: number; onPageChange: (page: number) => void };
}

const COLUMNS: [string, string][] = [
  ["name", "Name"],
  ["email", "Email"],
  ["ticketType", "Ticket"],
  ["registration", "Registration"],
  ["timestampLabel", "Time"],
];

export function AttendeeTable({
  rows,
  loading = false,
  error = null,
  onRetry,
  search,
  onSearchChange,
  filterGroups,
  filterSelection,
  onFilterChange,
  selectedIds,
  onSelectChange,
  rowActions,
  sort,
  onSortChange,
  pagination,
}: AttendeeTableProps) {
  const canSelect = selectedIds !== undefined && onSelectChange !== undefined;
  return (
    <section aria-label="Guest list">
      {onSearchChange && <AttendeeSearch value={search ?? ""} onChange={onSearchChange} />}
      {filterGroups && onFilterChange && (
        <AttendeeFilters groups={filterGroups} selection={filterSelection ?? {}} onChange={onFilterChange} />
      )}
      {loading ? (
        <p role="status">Loading the guest list…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      ) : rows.length === 0 ? (
        <p>{search || Object.values(filterSelection ?? {}).some(Boolean) ? "No attendees match these filters." : "No attendees yet."}</p>
      ) : (
        <table>
          <thead>
            <tr>
              {canSelect && <th scope="col">Select</th>}
              {COLUMNS.map(([column, label]) => (
                <th key={column} scope="col" aria-sort={sort?.column === column ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}>
                  {onSortChange ? (
                    <button
                      type="button"
                      onClick={() => onSortChange({ column, direction: sort?.column === column && sort.direction === "asc" ? "desc" : "asc" })}
                    >
                      {label}
                    </button>
                  ) : (
                    label
                  )}
                </th>
              ))}
              {rowActions && <th scope="col">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <AttendeeRow
                key={row.id}
                name={row.name}
                email={row.email}
                ticketType={row.ticketType}
                registration={row.registration}
                attendance={row.attendance}
                timestampLabel={row.timestampLabel}
                selected={selectedIds?.includes(row.id)}
                onSelect={canSelect ? () => onSelectChange(row.id) : undefined}
                actions={rowActions?.(row)}
              />
            ))}
          </tbody>
        </table>
      )}
      {pagination && pagination.pageCount > 1 && (
        <div>
          <button type="button" disabled={pagination.page <= 1} onClick={() => pagination.onPageChange(pagination.page - 1)}>
            Previous
          </button>
          <span>
            Page {pagination.page} of {pagination.pageCount}
          </span>
          <button type="button" disabled={pagination.page >= pagination.pageCount} onClick={() => pagination.onPageChange(pagination.page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export default AttendeeTable;
