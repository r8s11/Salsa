import { useMemo } from "react";
import AdminFilterDrawer, { type FilterSection, type FilterOption } from "../common/AdminFilterDrawer";
import {
  VENUE_STATUS_LABEL,
  type VenueFilters,
} from "../../model/venuesQuery";
import { toggleArrayItem } from "../../../../shared/utils/toggleArrayItem";

interface AdminVenuesFilterDrawerProps {
  open: boolean;
  filters: VenueFilters;
  onFiltersChange: (filters: VenueFilters) => void;
  onClose: () => void;
  onApply?: () => void;
}

const STATUS_OPTIONS: FilterOption[] = [
  { value: "active", label: VENUE_STATUS_LABEL.active },
  { value: "needs_review", label: VENUE_STATUS_LABEL.needs_review },
  { value: "archived", label: VENUE_STATUS_LABEL.archived },
];

const HAS_UPCOMING_OPTIONS: FilterOption[] = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
  { value: "null", label: "Either" },
];

const EMPTY_FILTERS: Pick<VenueFilters, "city" | "state" | "status" | "has_upcoming"> = {
  city: [],
  state: [],
  status: [],
  has_upcoming: null,
};

export default function AdminVenuesFilterDrawer({
  open,
  filters,
  onFiltersChange,
  onClose,
  onApply,
}: AdminVenuesFilterDrawerProps) {
  // Note: knownCities and knownStates would ideally come from a distinct query or be passed as props.
  // For now, the parent should pass them via the filters or we derive from loaded data.
  // This is a limitation of the current approach - the original drawer derived from submissions.

  const sections = useMemo<FilterSection[]>(() => [
    {
      id: "venue-status",
      label: "Status",
      type: "multiselect",
      options: STATUS_OPTIONS,
      value: filters.status,
      onToggle: (value) =>
        onFiltersChange({
          ...filters,
          status: toggleArrayItem(filters.status, value) as VenueFilters["status"],
        }),
    },
    {
      id: "venue-city",
      label: "City",
      type: "multiselect",
      options: [
        { value: "Boston", label: "Boston" },
        { value: "Cambridge", label: "Cambridge" },
        { value: "Somerville", label: "Somerville" },
        { value: "New York", label: "New York" },
        { value: "Brooklyn", label: "Brooklyn" },
      ],
      value: filters.city,
      onToggle: (value) =>
        onFiltersChange({
          ...filters,
          city: toggleArrayItem(filters.city, value) as VenueFilters["city"],
        }),
    },
    {
      id: "venue-state",
      label: "State / Region",
      type: "multiselect",
      options: [
        { value: "MA", label: "MA" },
        { value: "NY", label: "NY" },
        { value: "CA", label: "CA" },
        { value: "TX", label: "TX" },
        { value: "FL", label: "FL" },
        { value: "PA", label: "PA" },
        { value: "IL", label: "IL" },
        { value: "CO", label: "CO" },
        { value: "WA", label: "WA" },
      ],
      value: filters.state,
      onToggle: (value) =>
        onFiltersChange({
          ...filters,
          state: toggleArrayItem(filters.state, value) as VenueFilters["state"],
        }),
    },
    {
      id: "venue-has-upcoming",
      label: "Has Upcoming Events",
      type: "select",
      options: HAS_UPCOMING_OPTIONS,
      value: filters.has_upcoming === true ? "true" : filters.has_upcoming === false ? "false" : "null",
      placeholder: "Either",
      onChange: (value) =>
        onFiltersChange({
          ...filters,
          has_upcoming: value === "true" ? true : value === "false" ? false : null,
        }),
    },
  ], [filters, onFiltersChange]);

  const handleClearAll = () => onFiltersChange({ ...filters, ...EMPTY_FILTERS });

  return (
    <AdminFilterDrawer
      open={open}
      title="More Filters"
      sections={sections}
      onClearAll={handleClearAll}
      onApply={onApply ?? onClose}
      onClose={onClose}
      applyLabel="Apply"
      clearLabel="Clear All"
    />
  );
}