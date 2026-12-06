import AdminEventsTable, {
  type FocusRequest,
  type RowAction,
  type TableSelection,
} from "./AdminEventsTable";
import AdminEventsEmptyState, { type EventsEmptyKind } from "./AdminEventsEmptyState";
import AdminPagination from "../common/AdminPagination";
import type { SortDir } from "../../model/listState";
import type { DatabaseEvent } from "../../../events/model/types";
import type { SortKey } from "../../model/eventsQuery";

/**
 * Everything inside the list's table panel: the skeleton while loading, the
 * matching empty state, or the table and its pager. The card keeps one role
 * and one label, so switching states never remounts the panel.
 */
export default function AdminEventsTableCard({
  view,
  isLoading,
  size,
  emptyKind,
  viewLabel,
  onCreate,
  onClearFilters,
  events,
  duplicateIds,
  sort,
  onSortChange,
  onAction,
  busy,
  busyIds,
  errorId,
  error,
  selection,
  focusRequest,
  hideCity,
  page,
  pageCount,
  total,
  from,
  to,
  pageSize,
  onPageChange,
  onSizeChange,
}: {
  view: string;
  isLoading: boolean;
  size: number;
  emptyKind: EventsEmptyKind;
  viewLabel?: string;
  onCreate: () => void;
  onClearFilters: () => void;
  events: DatabaseEvent[];
  duplicateIds: ReadonlySet<string>;
  sort: { key: SortKey; dir: SortDir };
  onSortChange: (key: SortKey) => void;
  onAction: (action: RowAction, event: DatabaseEvent) => void;
  busy: { id: string; action: RowAction } | null;
  busyIds: ReadonlySet<string>;
  errorId: string | null;
  error: string | null;
  selection?: TableSelection;
  focusRequest: FocusRequest | null;
  hideCity: boolean;
  page: number;
  pageCount: number;
  total: number;
  from: number;
  to: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
}) {
  return (
    <div
      className="admin-card admin-events-page__table-card"
      role="tabpanel"
      aria-labelledby={`admin-view-tab-${view}`}
    >
      {isLoading ? (
        <div className="admin-events-page__skeleton" aria-busy="true">
          <p role="status" className="admin-events-page__status">
            Loading events…
          </p>
          {Array.from({ length: size }, (_, index) => (
            <div key={index} className="admin-events-page__skeleton-row" aria-hidden="true">
              <span className="admin-skeleton admin-events-page__skeleton-thumb" />
              <span className="admin-events-page__skeleton-lines">
                <span className="admin-skeleton admin-events-page__skeleton-line" />
                <span className="admin-skeleton admin-events-page__skeleton-line admin-events-page__skeleton-line--short" />
              </span>
              <span className="admin-skeleton admin-events-page__skeleton-pill" />
            </div>
          ))}
        </div>
      ) : total === 0 ? (
        <AdminEventsEmptyState
          kind={emptyKind}
          viewLabel={viewLabel}
          onCreate={onCreate}
          onClearFilters={onClearFilters}
        />
      ) : (
        <>
          <AdminEventsTable
            events={events}
            duplicateIds={duplicateIds}
            sort={sort}
            onSortChange={onSortChange}
            onAction={onAction}
            busy={busy}
            busyIds={busyIds}
            errorId={errorId}
            error={error}
            selection={selection}
            focusRequest={focusRequest}
            hideCity={hideCity}
          />
          <AdminPagination
            page={page}
            pageCount={pageCount}
            total={total}
            from={from}
            to={to}
            size={pageSize}
            onPageChange={onPageChange}
            onSizeChange={onSizeChange}
          />
        </>
      )}
    </div>
  );
}
