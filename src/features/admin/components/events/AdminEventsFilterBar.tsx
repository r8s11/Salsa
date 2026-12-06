import { X } from "lucide-react";
import AdminEventsToolbar from "./AdminEventsToolbar";
import type { EventFilters, SortKey } from "../../model/eventsQuery";
import type { SortDir } from "../../model/listState";

type EventSort = { key: SortKey; dir: SortDir };

export type EventsFilterChip = { key: string; label: string; onRemove: () => void };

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
  chips: EventsFilterChip[];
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

      {chips.length > 0 && (
        <div className="admin-events-page__chips">
          {chips.map((chip) => (
            <div key={chip.key} className="admin-chip admin-filter-chip">
              <span>{chip.label}</span>
              <button
                type="button"
                className="admin-filter-chip-dismiss"
                aria-label={`Remove ${chip.label} filter`}
                onClick={chip.onRemove}
              >
                <X size={14} />
              </button>
            </div>
          ))}
          {chips.length >= 2 && (
            <button
              type="button"
              className="admin-btn admin-btn--ghost admin-events-page__clear-all"
              onClick={onClearAll}
            >
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}
