import { useMemo } from "react";
import AdminFilterDrawer, { type FilterSection } from "../common/AdminFilterDrawer";
import {
  FOUNDER_REQUEST_SORT_OPTIONS,
  type FounderRequestFilters,
  type FounderRequestSort,
} from "../../model/founderRequestsQuery";

interface AdminFounderRequestsFilterDrawerProps {
  open: boolean;
  filters: FounderRequestFilters;
  onFiltersChange: (filters: FounderRequestFilters) => void;
  sort: FounderRequestSort;
  onSortChange: (sort: FounderRequestSort) => void;
  onClose: () => void;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export default function AdminFounderRequestsFilterDrawer({
  open,
  filters,
  onFiltersChange,
  sort,
  onSortChange,
  onClose,
}: AdminFounderRequestsFilterDrawerProps) {
  const sections = useMemo<FilterSection[]>(() => [
    {
      id: "founder-search",
      label: "Search",
      type: "search",
      value: filters.search,
      placeholder: "Search name, email, organization...",
      onChange: (value) => onFiltersChange({ ...filters, search: value }),
    },
    {
      id: "founder-status",
      label: "Status",
      type: "select",
      options: STATUS_OPTIONS,
      value: filters.status,
      placeholder: "All",
      onChange: (value) =>
        onFiltersChange({ ...filters, status: value as FounderRequestFilters["status"] }),
    },
    {
      id: "founder-sort",
      label: "Sort",
      type: "sort",
      options: FOUNDER_REQUEST_SORT_OPTIONS.flatMap((option) => [
        { value: `${option.key}|asc`, label: `${option.label} (asc)` },
        { value: `${option.key}|desc`, label: `${option.label} (desc)` },
      ]),
      value: `${sort.key}|${sort.dir}`,
      onChange: (value) => {
        const [key, dir] = value.split("|") as [FounderRequestSort["key"], FounderRequestSort["dir"]];
        onSortChange({ key, dir });
      },
    },
  ], [filters, onFiltersChange, sort, onSortChange]);

  const handleClear = () => onFiltersChange({ status: "all", search: "" });

  return (
    <AdminFilterDrawer
      open={open}
      title="Filters"
      sections={sections}
      onClearAll={handleClear}
      onClose={onClose}
      closeLabel="Apply"
      clearLabel="Clear all filters"
    />
  );
}