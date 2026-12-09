import React from "react";
import { Search, SlidersHorizontal, ChevronDown, Check } from "lucide-react";
import { useDebouncedSearch } from "../../../../shared/hooks/useDebouncedSearch";
import { useDropdown } from "../../../../shared/hooks/useDropdown";
import AdminViewTabs from "../shell/AdminViewTabs";
import "./AdminToolbar.css";

export interface ToolbarSearchConfig {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export interface ToolbarDropdownConfig<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T[];
  onToggle: (value: T) => void;
  summary: string;
}

export interface ToolbarSortConfig {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

export interface ToolbarDateConfig {
  from?: string | null;
  to?: string | null;
  onFromChange: (value: string | null) => void;
  onToChange: (value: string | null) => void;
}

export interface AdminToolbarProps {
  /** Search configuration */
  search?: ToolbarSearchConfig;
  /** Dropdown filter configuration */
  dropdown?: ToolbarDropdownConfig<string>;
  /** Sort configuration */
  sort?: ToolbarSortConfig;
  /** Date range configuration */
  dateRange?: ToolbarDateConfig;
  /** View tabs configuration */
  viewTabs?: {
    views: { view: string; label: string }[];
    active: string;
    counts: Record<string, number>;
    ariaLabel: string;
    selectId: string;
    selectLabel: string;
    onChange: (view: string) => void;
  };
  /** Filter drawer integration */
  drawerFilterCount: number;
  onOpenDrawer: () => void;
  /** Additional actions */
  actions?: React.ReactNode;
}

function DropdownButton({
  label,
  summary,
  open,
  toggle,
  wrapRef,
  options,
  value,
  onToggle,
}: {
  label: string;
  summary: string;
  open: boolean;
  toggle: () => void;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  options: { value: string; label: string }[];
  value: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="admin-toolbar__dropdown" ref={wrapRef}>
      <button
        type="button"
        className="admin-toolbar__dropdown-trigger"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="admin-toolbar__dropdown-label">{label}</span>
        <span className="admin-toolbar__dropdown-value">{summary}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="admin-toolbar__dropdown-panel" role="listbox">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value.includes(option.value)}
              className={`admin-toolbar__dropdown-option ${value.includes(option.value) ? "admin-toolbar__dropdown-option--selected" : ""}`}
              onClick={() => onToggle(option.value)}
            >
              {option.label}
              {value.includes(option.value) && <Check size={14} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminToolbar({
  search,
  dropdown,
  sort,
  dateRange,
  viewTabs,
  drawerFilterCount,
  onOpenDrawer,
  actions,
}: AdminToolbarProps) {
  const searchInput = useDebouncedSearch(search?.value ?? "", search?.onChange ?? (() => {}));
  const dropdownState = useDropdown();

  return (
    <div className="admin-toolbar">
      {search && (
        <div className="admin-toolbar__search">
          <label htmlFor="admin-toolbar-search" className="admin-visually-hidden">
            Search
          </label>
          <Search className="admin-toolbar__search-icon" size={16} aria-hidden="true" />
          <input
            id="admin-toolbar-search"
            type="search"
            className="admin-input admin-toolbar__search-input"
            placeholder={search.placeholder ?? "Search…"}
            value={searchInput.input}
            onChange={(e) => searchInput.handleInput(e.target.value)}
          />
        </div>
      )}

      {dropdown && (
        <DropdownButton
          label={dropdown.label}
          summary={dropdown.summary}
          open={dropdownState.open}
          toggle={dropdownState.toggle}
          wrapRef={dropdownState.wrapRef}
          options={dropdown.options}
          value={dropdown.value}
          onToggle={dropdown.onToggle}
        />
      )}

      {sort && (
        <div className="admin-toolbar__sort">
          <label htmlFor="admin-toolbar-sort" className="admin-visually-hidden">
            Sort
          </label>
          <select
            id="admin-toolbar-sort"
            className="admin-select admin-toolbar__sort-select"
            value={sort.value}
            onChange={(e) => sort.onChange(e.target.value)}
          >
            {sort.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {dateRange && (
        <div className="admin-toolbar__date-range">
          <div className="admin-toolbar__date-field">
            <label htmlFor="admin-toolbar-date-from" className="admin-visually-hidden">
              From
            </label>
            <input
              id="admin-toolbar-date-from"
              type="date"
              className="admin-input"
              value={dateRange.from ?? ""}
              onChange={(e) => dateRange.onFromChange(e.target.value || null)}
            />
          </div>
          <div className="admin-toolbar__date-field">
            <label htmlFor="admin-toolbar-date-to" className="admin-visually-hidden">
              To
            </label>
            <input
              id="admin-toolbar-date-to"
              type="date"
              className="admin-input"
              value={dateRange.to ?? ""}
              onChange={(e) => dateRange.onToChange(e.target.value || null)}
            />
          </div>
        </div>
      )}

      {viewTabs && (
        <AdminViewTabs
          views={viewTabs.views}
          active={viewTabs.active}
          counts={viewTabs.counts}
          ariaLabel={viewTabs.ariaLabel}
          selectId={viewTabs.selectId}
          selectLabel={viewTabs.selectLabel}
          onChange={viewTabs.onChange}
        />
      )}

      <div className="admin-toolbar__actions">
        {actions}
        <button
          type="button"
          className={`admin-toolbar__filters-btn admin-btn admin-btn--ghost ${drawerFilterCount > 0 ? "admin-toolbar__filters-btn--active" : ""}`}
          onClick={onOpenDrawer}
          aria-label="Open filters"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span className="admin-toolbar__filters-text">Filters</span>
          {drawerFilterCount > 0 && (
            <span className="admin-toolbar__filters-count">{drawerFilterCount}</span>
          )}
        </button>
      </div>
    </div>
  );
}