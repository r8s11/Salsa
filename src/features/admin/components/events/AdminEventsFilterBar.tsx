import AdminEventsToolbar from "./AdminEventsToolbar";
import AdminFilterChips, { type AdminFilterChip } from "../common/AdminFilterChips";
import type { EventFilters, SortKey } from "../../model/eventsQuery";
import type { SortDir } from "../../model/listState";

type EventSort = { key: SortKey; dir: SortDir };

/**
 * The list's filter card: the toolbar, then one chip per active filter so the
 * current query is readable without reopening the drawer.
 */
export default function AdminEventsFilterBar({
  filters,
  onFiltersChange,
  sort,
  onSortChange,
  drawerFilterCount,
  onOpenDrawer,
  chips,
  onClearAll,
}: {
  filters: EventFilters;
  onFiltersChange: (next: EventFilters) => void;
  sort: EventSort;
  onSortChange: (next: EventSort) => void;
  drawerFilterCount: number;
  onOpenDrawer: () => void;
  chips: AdminFilterChip[];
  onClearAll: () => void;
}) {
  return (
    <div className="admin-card admin-events-page__toolbar-card">
      <AdminEventsToolbar
        filters={filters}
        onFiltersChange={onFiltersChange}
        sort={sort}
        onSortChange={onSortChange}
        drawerFilterCount={drawerFilterCount}
        onOpenDrawer={onOpenDrawer}
      />

      <AdminFilterChips chips={chips} onClearAll={onClearAll} />
    </div>
  );
}
